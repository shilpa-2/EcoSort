"""Classification and Grad-CAM explainability endpoints."""

from flask import Blueprint, current_app, jsonify, request

from backend.utils.image_utils import ImageValidationError, validate_and_decode_image
from ml.prediction.predictor import ModelNotConfiguredError

classify_bp = Blueprint("classify", __name__, url_prefix="/api")


def _extract_uploaded_image():
    if "image" not in request.files:
        raise ImageValidationError("Missing 'image' file field in multipart form-data.")
    file_storage = request.files["image"]
    if not file_storage or not file_storage.filename:
        raise ImageValidationError("No image file selected.")
    file_bytes = file_storage.read()
    max_bytes = current_app.config["MAX_CONTENT_LENGTH"]
    try:
        return validate_and_decode_image(
            file_bytes=file_bytes,
            filename=file_storage.filename,
            max_size_bytes=max_bytes,
        )
    finally:
        del file_bytes


@classify_bp.post("/classify")
def classify_waste():
    ml_service = current_app.extensions["ml_service"]
    rec_service = current_app.extensions["recommendation_service"]
    db_manager = current_app.extensions["db_manager"]

    try:
        rgb_array, thumbnail_data_url, safe_filename = _extract_uploaded_image()
    except ImageValidationError as exc:
        return jsonify({"error": str(exc), "error_code": "INVALID_IMAGE"}), 400

    requested_model = request.form.get("model_id") or None
    simulate = request.form.get("simulate", "false").lower() == "true"
    include_gradcam = request.form.get("include_gradcam", "true").lower() == "true"
    region = request.form.get("region") or None
    try:
        conf_threshold = float(request.form.get("confidence_threshold", "60.0"))
        conf_threshold = max(0.0, min(100.0, conf_threshold))
    except ValueError:
        conf_threshold = 60.0

    try:
        prediction = ml_service.classify(
            image_rgb=rgb_array,
            model_id=requested_model,
            simulate=simulate,
        )
    except ModelNotConfiguredError as exc:
        return (
            jsonify(
                {
                    "error": str(exc),
                    "error_code": "MODEL_NOT_CONFIGURED",
                    "model_info": ml_service.get_model_info(),
                }
            ),
            503,
        )

    prediction["low_confidence_warning"] = float(prediction["confidence"]) < conf_threshold
    prediction["confidence_threshold"] = conf_threshold

    recommendation = rec_service.get_recommendation(
        prediction["predicted_category"], region=region
    )

    gradcam_result = None
    if include_gradcam:
        gradcam_result = ml_service.explain_gradcam(
            image_rgb=rgb_array,
            model_id=prediction["model_id"],
            class_index=prediction["predicted_index"],
            simulate=simulate,
        )

    del rgb_array

    saved_record = db_manager.save_classification(
        {
            "predicted_category": prediction["predicted_category"],
            "confidence": prediction["confidence"],
            "all_scores": prediction["all_scores"],
            "model_id": prediction["model_id"],
            "model_name": prediction["model_name"],
            "simulated": prediction["simulated"],
            "recyclable": recommendation["recyclable"],
            "recommended_bin": recommendation["recommended_bin"],
            "disposal_method": recommendation["disposal_method"],
            "preparation_steps": recommendation["preparation_steps"],
            "environmental_info": recommendation["environmental_impact"],
            "thumbnail_data_url": thumbnail_data_url,
            "filename": safe_filename,
            "inference_time_ms": prediction["inference_time_ms"],
        }
    )

    return jsonify(
        {
            "id": saved_record["id"],
            "created_at": saved_record["created_at"],
            "filename": safe_filename,
            "thumbnail_data_url": thumbnail_data_url,
            "prediction": prediction,
            "recommendation": recommendation,
            "gradcam": gradcam_result,
        }
    )


@classify_bp.post("/gradcam")
def generate_gradcam_endpoint():
    ml_service = current_app.extensions["ml_service"]

    try:
        rgb_array, _, _ = _extract_uploaded_image()
    except ImageValidationError as exc:
        return jsonify({"error": str(exc), "error_code": "INVALID_IMAGE"}), 400

    requested_model = request.form.get("model_id") or None
    simulate = request.form.get("simulate", "false").lower() == "true"
    raw_class_idx = request.form.get("class_index")
    class_index = int(raw_class_idx) if raw_class_idx is not None and raw_class_idx.isdigit() else None

    try:
        alpha = float(request.form.get("alpha", "0.45"))
        alpha = max(0.1, min(0.9, alpha))
    except ValueError:
        alpha = 0.45

    result = ml_service.explain_gradcam(
        image_rgb=rgb_array,
        model_id=requested_model,
        class_index=class_index,
        simulate=simulate,
        alpha=alpha,
    )
    del rgb_array
    status_code = 200 if result.get("available") else 422
    return jsonify(result), status_code
