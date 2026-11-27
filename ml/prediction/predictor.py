"""Memory-efficient, lazy-loading model runner for EcoSort CNN models."""

from __future__ import annotations

import gc
from pathlib import Path
import threading
import time
from typing import Any, Optional
import zipfile

import cv2
import numpy as np

from ml.config import CLASS_NAMES, IMG_SIZE, MODEL_REGISTRY, SAVED_MODELS_DIR, resolve_model_file


class ModelNotConfiguredError(RuntimeError):
    """Raised when no trained model artifact is available on disk."""


def preprocess_single_image_array(
    image_rgb: np.ndarray,
    preprocessing_mode: str = "mobilenetv2",
) -> np.ndarray:
    """Preprocess an HxWx3 RGB numpy image into a float32 (1, 224, 224, 3) tensor."""
    if image_rgb.shape[:2] != IMG_SIZE:
        resized = cv2.resize(image_rgb, IMG_SIZE, interpolation=cv2.INTER_AREA)
    else:
        resized = image_rgb
    arr = np.expand_dims(resized.astype(np.float32), axis=0)
    if preprocessing_mode == "mobilenetv2":
        # Exact mathematical equivalent of tf.keras.applications.mobilenet_v2.preprocess_input
        return (arr / 127.5) - 1.0
    return arr / 255.0


class WastePredictor:
    """Thread-safe lazy loader and single-active-model cache for EcoSort CNNs."""

    def __init__(
        self,
        saved_models_dir: Path = SAVED_MODELS_DIR,
        max_cached_models: int = 1,
    ) -> None:
        self.saved_models_dir = Path(saved_models_dir)
        self.max_cached_models = max(1, int(max_cached_models))
        self._cache: dict[str, dict[str, Any]] = {}
        self._lock = threading.Lock()
        self._tf = None

    def _get_tf(self):
        """Import TensorFlow lazily on first inference and limit thread pools to save RAM."""
        if self._tf is None:
            import tensorflow as tf

            try:
                tf.config.threading.set_intra_op_parallelism_threads(1)
                tf.config.threading.set_inter_op_parallelism_threads(1)
            except RuntimeError:
                pass
            self._tf = tf
        return self._tf

    @staticmethod
    def _is_valid_model_file(path: Optional[Path]) -> bool:
        if path is None or not path.is_file() or path.stat().st_size == 0:
            return False
        if path.suffix.lower() == ".keras":
            return zipfile.is_zipfile(path)
        return True

    def get_available_models(self, verify_load: bool = False) -> list[dict[str, Any]]:
        """Inspect saved_models directory without eagerly loading all TF models into RAM."""
        models_info = []
        for model_id, meta in MODEL_REGISTRY.items():
            path = resolve_model_file(model_id, self.saved_models_dir)
            size_mb = round(path.stat().st_size / (1024 * 1024), 2) if path else None
            available = self._is_valid_model_file(path)
            if available and verify_load and model_id not in self._cache:
                try:
                    self.load_model(model_id)
                except Exception:
                    available = False

            models_info.append(
                {
                    "id": model_id,
                    "name": meta["name"],
                    "description": meta["description"],
                    "preprocessing": meta["preprocessing"],
                    "expected_file": meta["filename"],
                    "available": available,
                    "status": "Ready" if available else "Not Available",
                    "loaded": model_id in self._cache,
                    "size_mb": size_mb,
                }
            )
        return models_info

    def has_any_model(self) -> bool:
        return any(m["available"] for m in self.get_available_models(verify_load=False))

    def resolve_requested_model(self, requested_id: str | None = None) -> str:
        """Return requested model_id if available, or fallback to default/first available."""
        available = [
            m["id"] for m in self.get_available_models(verify_load=False) if m["available"]
        ]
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

    def load_model(self, model_id: str) -> tuple[Any, dict[str, Any]]:
        """Lazily load and cache the active TensorFlow Keras model, evicting older ones."""
        with self._lock:
            if model_id in self._cache:
                entry = self._cache[model_id]
                return entry["model"], entry["meta"]

            path = resolve_model_file(model_id, self.saved_models_dir)
            if not self._is_valid_model_file(path):
                raise ModelNotConfiguredError(
                    f"Model file for '{model_id}' not found or invalid in {self.saved_models_dir}."
                )

            tf = self._get_tf()

            # Evict older cached models to stay well within Render's 512 MB RAM ceiling
            if len(self._cache) >= self.max_cached_models:
                self._cache.clear()
                tf.keras.backend.clear_session()
                gc.collect()

            model = tf.keras.models.load_model(path, compile=False)
            meta = {
                **MODEL_REGISTRY[model_id],
                "size_mb": round(path.stat().st_size / (1024 * 1024), 2),
                "total_parameters": int(model.count_params()),
            }
            self._cache[model_id] = {
                "model": model,
                "meta": meta,
                "grad_models": {},
            }
            return model, meta

    def get_or_build_grad_model(self, model_id: str, target_layer_name: str):
        """Reuse cached Grad-CAM sub-model for the active model instead of rebuilding per request."""
        with self._lock:
            entry = self._cache.get(model_id)
            if entry is None:
                model, _ = self.load_model(model_id)
                entry = self._cache[model_id]
            else:
                model = entry["model"]

            grad_models = entry.setdefault("grad_models", {})
            if target_layer_name not in grad_models:
                tf = self._get_tf()
                grad_models[target_layer_name] = tf.keras.Model(
                    inputs=model.inputs,
                    outputs=[model.get_layer(target_layer_name).output, model.output],
                )
            return grad_models[target_layer_name]

    def clear_cache(self) -> None:
        with self._lock:
            self._cache.clear()
            if self._tf is not None:
                self._tf.keras.backend.clear_session()
            gc.collect()

    def predict(
        self,
        image_rgb: np.ndarray,
        model_id: str | None = None,
    ) -> dict[str, Any]:
        """Preprocess an RGB image array and run real CNN inference with minimal overhead."""
        resolved_id = self.resolve_requested_model(model_id)
        model, meta = self.load_model(resolved_id)

        input_tensor = preprocess_single_image_array(
            image_rgb, preprocessing_mode=meta["preprocessing"]
        )

        start = time.perf_counter()
        # Direct forward pass avoids Keras model.predict() Dataset/EpochIterator overhead
        raw_out = model(input_tensor, training=False)
        raw_probs = raw_out.numpy()[0] if hasattr(raw_out, "numpy") else np.asarray(raw_out)[0]
        inference_ms = round((time.perf_counter() - start) * 1000.0, 2)

        probs = np.asarray(raw_probs, dtype=np.float64)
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

        del input_tensor, raw_out, raw_probs, probs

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
