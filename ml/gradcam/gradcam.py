"""Memory-efficient Grad-CAM explainable AI visualization for EcoSort CNN models."""

import base64
from typing import Any, Optional

import cv2
import numpy as np

from ml.config import CLASS_NAMES, IMG_SIZE
from ml.prediction.predictor import preprocess_single_image_array


def find_last_conv_layer_name(model: Any) -> Optional[str]:
    """Identify the final 4D spatial feature-map layer suitable for Grad-CAM."""
    import tensorflow as tf

    preferred_names = ("last_conv", "out_relu", "Conv_1")
    for name in preferred_names:
        try:
            layer = model.get_layer(name)
            shape = getattr(layer.output, "shape", None)
            if shape is not None and len(shape) == 4:
                return layer.name
        except ValueError:
            pass

    for layer in reversed(model.layers):
        try:
            shape = getattr(layer.output, "shape", None)
        except Exception:
            shape = None
        if shape is not None and len(shape) == 4:
            if isinstance(
                layer,
                (
                    tf.keras.layers.Conv2D,
                    tf.keras.layers.DepthwiseConv2D,
                    tf.keras.layers.SeparableConv2D,
                    tf.keras.layers.Activation,
                    tf.keras.layers.ReLU,
                    tf.keras.layers.BatchNormalization,
                ),
            ):
                return layer.name

    return None


def _encode_rgb_to_data_url(image_rgb: np.ndarray) -> str:
    bgr = cv2.cvtColor(image_rgb, cv2.COLOR_RGB2BGR)
    ok, encoded = cv2.imencode(".png", bgr)
    del bgr
    if not ok:
        raise RuntimeError("Failed to encode Grad-CAM image as PNG.")
    b64 = base64.b64encode(encoded.tobytes()).decode("ascii")
    del encoded
    return f"data:image/png;base64,{b64}"


def generate_gradcam(
    model: Any,
    image_rgb: np.ndarray,
    preprocessing_mode: str = "mobilenetv2",
    class_index: Optional[int] = None,
    alpha: float = 0.45,
    grad_model: Optional[Any] = None,
) -> dict[str, Any]:
    """Compute Grad-CAM heatmap and overlay for an RGB image with minimal memory overhead."""
    import tensorflow as tf

    target_layer_name = find_last_conv_layer_name(model)
    if target_layer_name is None:
        return {
            "available": False,
            "reason": (
                "No 4D spatial convolutional layer was found in this model graph, "
                "so Grad-CAM cannot be computed."
            ),
        }

    try:
        resized_rgb = (
            cv2.resize(image_rgb, IMG_SIZE, interpolation=cv2.INTER_AREA)
            if image_rgb.shape[:2] != IMG_SIZE
            else image_rgb
        )
        input_tensor = preprocess_single_image_array(
            resized_rgb, preprocessing_mode=preprocessing_mode
        )

        active_grad_model = grad_model or tf.keras.Model(
            inputs=model.inputs,
            outputs=[model.get_layer(target_layer_name).output, model.output],
        )

        with tf.GradientTape() as tape:
            inputs_tf = tf.cast(input_tensor, tf.float32)
            conv_outputs, predictions = active_grad_model(inputs_tf, training=False)
            if isinstance(predictions, (list, tuple)):
                predictions = predictions[0]
            if class_index is None:
                class_index = int(tf.argmax(predictions[0]).numpy())
            loss = predictions[:, class_index]

        grads = tape.gradient(loss, conv_outputs)
        del tape, inputs_tf, predictions, loss, input_tensor

        if grads is None:
            del conv_outputs
            return {
                "available": False,
                "reason": "Gradients with respect to the target convolutional layer were None.",
            }

        pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))
        heatmap = tf.reduce_sum(conv_outputs[0] * pooled_grads, axis=-1)
        del grads, conv_outputs, pooled_grads

        heatmap = tf.maximum(heatmap, 0.0)
        max_val = tf.reduce_max(heatmap)
        if float(max_val) > 1e-8:
            heatmap = heatmap / max_val
        heatmap_np = heatmap.numpy().astype(np.float32)
        del heatmap, max_val

        heatmap_resized = cv2.resize(heatmap_np, IMG_SIZE, interpolation=cv2.INTER_CUBIC)
        heatmap_uint8 = np.uint8(np.clip(heatmap_resized, 0.0, 1.0) * 255)
        del heatmap_np, heatmap_resized

        heatmap_bgr = cv2.applyColorMap(heatmap_uint8, cv2.COLORMAP_JET)
        heatmap_rgb = cv2.cvtColor(heatmap_bgr, cv2.COLOR_BGR2RGB)
        del heatmap_uint8, heatmap_bgr

        overlay_rgb = np.uint8(
            np.clip(
                (1.0 - alpha) * resized_rgb.astype(np.float32)
                + alpha * heatmap_rgb.astype(np.float32),
                0,
                255,
            )
        )

        orig_url = _encode_rgb_to_data_url(resized_rgb)
        heat_url = _encode_rgb_to_data_url(heatmap_rgb)
        over_url = _encode_rgb_to_data_url(overlay_rgb)
        del heatmap_rgb, overlay_rgb

        return {
            "available": True,
            "target_layer": target_layer_name,
            "target_class": CLASS_NAMES[class_index] if class_index < len(CLASS_NAMES) else str(class_index),
            "target_class_index": class_index,
            "original_image": orig_url,
            "heatmap_image": heat_url,
            "overlay_image": over_url,
            "explanation": (
                "The highlighted regions indicate the image areas that contributed most "
                "to the model's prediction."
            ),
        }
    except Exception as exc:
        return {
            "available": False,
            "reason": f"Grad-CAM computation could not be completed for this model: {exc}",
        }
