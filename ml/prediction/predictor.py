"""Model loading and real-time waste classification inference."""

from pathlib import Path
import threading
import time
from typing import Any

import numpy as np
import tensorflow as tf

from ml.config import CLASS_NAMES, MODEL_REGISTRY, SAVED_MODELS_DIR
from ml.evaluation.evaluate_models import resolve_model_file
from ml.preprocessing.preprocess import preprocess_single_image_array


class ModelNotConfiguredError(RuntimeError):
    """Raised when no trained model artifact is available on disk."""


class WastePredictor:
    """Thread-safe loader and inference runner for EcoSort CNN models."""

    def __init__(self, saved_models_dir: Path = SAVED_MODELS_DIR) -> None:
        self.saved_models_dir = Path(saved_models_dir)
        self._cache: dict[str, dict[str, Any]] = {}
        self._lock = threading.Lock()

    def get_available_models(self, verify_load: bool = True) -> list[dict[str, Any]]:
        """Inspect saved_models directory, verify loadability, and report availability."""
        models_info = []
        for model_id, meta in MODEL_REGISTRY.items():
            path = resolve_model_file(model_id, self.saved_models_dir)
            size_mb = round(path.stat().st_size / (1024 * 1024), 2) if path else None
            loadable = False
            if path is not None:
                if model_id in self._cache:
                    loadable = True
                elif verify_load:
                    try:
                        self.load_model(model_id)
                        loadable = True
                    except Exception:
                        loadable = False
                else:
                    loadable = True

            models_info.append(
                {
                    "id": model_id,
                    "name": meta["name"],
                    "description": meta["description"],
                    "preprocessing": meta["preprocessing"],
                    "expected_file": meta["filename"],
                    "available": loadable,
                    "status": "Ready" if loadable else "Not Available",
                    "loaded": model_id in self._cache,
                    "size_mb": size_mb,
                }
            )
        return models_info

    def has_any_model(self) -> bool:
        return any(m["available"] for m in self.get_available_models())

    def resolve_requested_model(self, requested_id: str | None = None) -> str:
        """Return requested model_id if available, or fallback to first available model."""
        available = [m["id"] for m in self.get_available_models() if m["available"]]
        if not available:
            raise ModelNotConfiguredError(
                "No trained CNN model file found in saved_models/. "
                "Train MobileNetV2 or Custom CNN first using the ml/training scripts."
            )
        if requested_id and requested_id in available:
            return requested_id
        if requested_id and requested_id in MODEL_REGISTRY:
            raise ModelNotConfiguredError(
                f"Requested model '{requested_id}' is not trained or missing from saved_models/. "
                f"Available trained models: {', '.join(available)}."
            )
        return "mobilenetv2" if "mobilenetv2" in available else available[0]

    def load_model(self, model_id: str) -> tuple[tf.keras.Model, dict[str, Any]]:
        """Load and cache a TensorFlow Keras model."""
        with self._lock:
            if model_id in self._cache:
                entry = self._cache[model_id]
                return entry["model"], entry["meta"]

            path = resolve_model_file(model_id, self.saved_models_dir)
            if path is None:
                raise ModelNotConfiguredError(
                    f"Model file for '{model_id}' not found in {self.saved_models_dir}."
                )

            model = tf.keras.models.load_model(path, compile=False)
            meta = {
                **MODEL_REGISTRY[model_id],
                "size_mb": round(path.stat().st_size / (1024 * 1024), 2),
                "total_parameters": int(model.count_params()),
            }
            self._cache[model_id] = {"model": model, "meta": meta}
            return model, meta

    def clear_cache(self) -> None:
        with self._lock:
            self._cache.clear()

    def predict(
        self,
        image_rgb: np.ndarray,
        model_id: str | None = None,
    ) -> dict[str, Any]:
        """Preprocess an RGB image array and run real CNN inference."""
        resolved_id = self.resolve_requested_model(model_id)
        model, meta = self.load_model(resolved_id)

        input_tensor = preprocess_single_image_array(
            image_rgb, preprocessing_mode=meta["preprocessing"]
        )

        start = time.perf_counter()
        raw_probs = model.predict(input_tensor, verbose=0)[0]
        inference_ms = round((time.perf_counter() - start) * 1000.0, 2)

        probs = np.asarray(raw_probs, dtype=np.float64)
        # Normalize safely in case model outputs logits or slight float drift
        if np.any(probs < 0) or not np.isclose(np.sum(probs), 1.0, atol=1e-2):
            exp = np.exp(probs - np.max(probs))
            probs = exp / np.sum(exp)

        pred_idx = int(np.argmax(probs))
        predicted_category = CLASS_NAMES[pred_idx]
        confidence = round(float(probs[pred_idx]) * 100.0, 2)

        all_scores = [
            {
                "category": CLASS_NAMES[i],
                "confidence": round(float(probs[i]) * 100.0, 2),
                "probability": round(float(probs[i]), 6),
            }
            for i in range(len(CLASS_NAMES))
        ]
        all_scores_sorted = sorted(all_scores, key=lambda item: item["confidence"], reverse=True)

        return {
            "predicted_category": predicted_category,
            "predicted_index": pred_idx,
            "confidence": confidence,
            "all_scores": all_scores,
            "sorted_scores": all_scores_sorted,
            "model_id": resolved_id,
            "model_name": meta["name"],
            "inference_time_ms": inference_ms,
            "simulated": False,
        }
