"""Backend service bridging Flask routes with the ML predictor and Grad-CAM modules."""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any, Optional

import cv2
import numpy as np

from ml.config import CLASS_NAMES, MODEL_REGISTRY, RESULTS_DIR
from ml.gradcam.gradcam import find_last_conv_layer_name, generate_gradcam
from ml.prediction.predictor import ModelNotConfiguredError, WastePredictor


class MLService:
    """Manages CNN inference, Grad-CAM generation, and explicit simulated demo previews."""

    def __init__(
        self,
        saved_models_dir: Path,
        default_model: str = "mobilenetv2",
        results_dir: Path = RESULTS_DIR,
    ) -> None:
        self.predictor = WastePredictor(saved_models_dir=saved_models_dir)
        self.default_model = default_model
        self.results_dir = Path(results_dir)

    def _load_measured_metrics(self) -> dict[str, Any]:
        summary_path = self.results_dir / "evaluation_summary.json"
        if not summary_path.is_file():
            return {}
        try:
            data = json.loads(summary_path.read_text())
            return data.get("models", {})
        except Exception:
            return {}

    def get_model_info(self) -> dict[str, Any]:
        models = self.predictor.get_available_models(verify_load=False)
        measured = self._load_measured_metrics()

        best_acc = -1.0
        best_model_id = None
        for m in models:
            ev = measured.get(m["id"], {})
            acc = ev.get("accuracy")
            m["accuracy"] = acc
            m["accuracy_percent"] = round(acc * 100.0, 2) if isinstance(acc, (int, float)) else None
            m["precision_macro"] = ev.get("precision_macro")
            m["recall_macro"] = ev.get("recall_macro")
            m["f1_macro"] = ev.get("f1_macro")
            m["avg_inference_time_ms"] = ev.get("avg_inference_time_ms")
            m["test_samples"] = ev.get("test_samples")
            m["recommended"] = False
            if m["available"] and isinstance(acc, (int, float)) and acc > best_acc:
                best_acc = acc
                best_model_id = m["id"]

        if best_model_id is None and any(m["available"] and m["id"] == "mobilenetv2" for m in models):
            best_model_id = "mobilenetv2"
        for m in models:
            if m["id"] == best_model_id:
                m["recommended"] = True

        available_ids = [m["id"] for m in models if m["available"]]
        active_default = (
            self.default_model
            if self.default_model in available_ids
            else (available_ids[0] if available_ids else None)
        )
        return {
            "model_available": len(available_ids) > 0,
            "active_default_model": active_default,
            "models": models,
            "supported_classes": CLASS_NAMES,
            "input_dimensions": "224x224x3 (RGB)",
            "setup_instructions": (
                "No trained CNN weights found in saved_models/. Download TrashNet via "
                "`python -m ml.dataset.download_trashnet`, train via "
                "`python -m ml.training.train_mobilenetv2` or `python -m ml.training.train_cnn`, "
                "or place `mobilenetv2_waste.keras` / `custom_cnn_waste.keras` into `saved_models/`."
            )
            if not available_ids
            else None,
        }

    def _run_simulated_demo(self, image_rgb: np.ndarray) -> dict[str, Any]:
        """Deterministic simulated preview ONLY when user explicitly activates Demo Mode."""
        t0 = time.perf_counter()
        small = cv2.resize(image_rgb, (64, 64), interpolation=cv2.INTER_AREA)
        hsv = cv2.cvtColor(small, cv2.COLOR_RGB2HSV).astype(np.float32)
        gray = cv2.cvtColor(small, cv2.COLOR_RGB2GRAY).astype(np.float32)

        mean_sat = float(np.mean(hsv[:, :, 1])) / 255.0
        mean_val = float(np.mean(hsv[:, :, 2])) / 255.0
        lap_var = float(cv2.Laplacian(gray, cv2.CV_32F).var()) / 2500.0
        mean_r, mean_g, mean_b = [float(x) / 255.0 for x in np.mean(small, axis=(0, 1))]

        # Deterministic feature scoring (clearly marked simulated, never presented as CNN output)
        raw_scores = np.array(
            [
                1.2 * max(0.1, mean_r - mean_b) + 0.6 * (1.0 - lap_var),  # Cardboard
                0.9 * (1.0 - mean_sat) + 0.8 * mean_g + 0.5 * lap_var,    # Glass
                1.1 * (1.0 - mean_sat) + 0.7 * lap_var + 0.3 * mean_val,  # Metal
                1.3 * mean_val + 0.9 * (1.0 - mean_sat),                  # Paper
                1.1 * mean_sat + 0.7 * mean_b + 0.4 * mean_val,           # Plastic
                0.8 * (1.0 - mean_val) + 0.6 * lap_var,                   # Trash
            ],
            dtype=np.float64,
        )
        exp = np.exp(raw_scores - np.max(raw_scores))
        probs = exp / np.sum(exp)
        pred_idx = int(np.argmax(probs))

        all_scores = [
            {
                "category": CLASS_NAMES[i],
                "confidence": round(float(probs[i]) * 100.0, 2),
                "probability": round(float(probs[i]), 6),
            }
            for i in range(len(CLASS_NAMES))
        ]
        sorted_scores = sorted(all_scores, key=lambda x: x["confidence"], reverse=True)
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        return {
            "predicted_category": CLASS_NAMES[pred_idx],
            "predicted_index": pred_idx,
            "confidence": round(float(probs[pred_idx]) * 100.0, 2),
            "all_scores": all_scores,
            "sorted_scores": sorted_scores,
            "model_id": "simulated_demo",
            "model_name": "Simulated Demo Mode (Heuristic Preview — Not Real CNN)",
            "inference_time_ms": elapsed_ms,
            "simulated": True,
        }

    def classify(
        self,
        image_rgb: np.ndarray,
        model_id: Optional[str] = None,
        simulate: bool = False,
    ) -> dict[str, Any]:
        """Run real CNN inference, or simulated demo ONLY if explicitly requested."""
        if simulate:
            return self._run_simulated_demo(image_rgb)

        target_model = model_id or self.default_model
        return self.predictor.predict(image_rgb, model_id=target_model)

    def explain_gradcam(
        self,
        image_rgb: np.ndarray,
        model_id: Optional[str] = None,
        class_index: Optional[int] = None,
        simulate: bool = False,
        alpha: float = 0.45,
    ) -> dict[str, Any]:
        """Generate real Grad-CAM heatmap for a trained CNN model."""
        if simulate:
            return {
                "available": False,
                "reason": (
                    "Grad-CAM requires convolutional feature maps and gradients from a trained "
                    "neural network. It is unavailable in Simulated Demo Mode."
                ),
            }

        try:
            resolved_id = self.predictor.resolve_requested_model(model_id or self.default_model)
            model, meta = self.predictor.load_model(resolved_id)
        except ModelNotConfiguredError as exc:
            return {
                "available": False,
                "reason": str(exc),
            }

        target_layer_name = find_last_conv_layer_name(model)
        cached_grad_model = (
            self.predictor.get_or_build_grad_model(resolved_id, target_layer_name)
            if target_layer_name
            else None
        )

        result = generate_gradcam(
            model=model,
            image_rgb=image_rgb,
            preprocessing_mode=meta["preprocessing"],
            class_index=class_index,
            alpha=alpha,
            grad_model=cached_grad_model,
        )
        result["model_id"] = resolved_id
        result["model_name"] = meta["name"]
        return result
