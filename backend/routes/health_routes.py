"""Health and model metadata endpoints."""

from flask import Blueprint, current_app, jsonify

health_bp = Blueprint("health", __name__, url_prefix="/api")


@health_bp.get("/health")
def health_check():
    ml_service = current_app.extensions["ml_service"]
    db_manager = current_app.extensions["db_manager"]

    model_info = ml_service.get_model_info()
    db_status = db_manager.status()

    return jsonify(
        {
            "status": "ok",
            "service": "EcoSort AI Backend",
            "model_available": model_info["model_available"],
            "active_default_model": model_info["active_default_model"],
            "database": db_status,
        }
    )


@health_bp.get("/model-info")
def model_info():
    ml_service = current_app.extensions["ml_service"]
    return jsonify(ml_service.get_model_info())
