"""EcoSort AI Flask REST API Application Factory and Entry Point."""

from __future__ import annotations

import os
import sys
from pathlib import Path

# Limit TensorFlow/OpenMP thread pools & encourage glibc heap trimming on constrained hosts (512 MB Render)
os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("TF_NUM_INTRAOP_THREADS", "1")
os.environ.setdefault("TF_NUM_INTEROP_THREADS", "1")
os.environ.setdefault("MALLOC_TRIM_THRESHOLD_", "100000")

# Ensure project root is importable regardless of working directory
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from flask import Flask, jsonify
from flask_cors import CORS
from werkzeug.exceptions import RequestEntityTooLarge

from backend.config import Config
from backend.database.db import DatabaseManager
from backend.routes.classify_routes import classify_bp
from backend.routes.dashboard_routes import dashboard_bp
from backend.routes.health_routes import health_bp
from backend.routes.history_routes import history_bp
from backend.services.evaluation_service import EvaluationService
from backend.services.ml_service import MLService
from backend.services.recommendation_service import RecommendationService


def create_app(config_overrides: dict | None = None) -> Flask:
    """Create and configure the Flask application instance."""
    app = Flask(__name__)
    app.config.from_object(Config)
    if config_overrides:
        app.config.update(config_overrides)

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=False,
    )

    db_manager = DatabaseManager(
        mongodb_uri=app.config["MONGODB_URI"],
        mongodb_db=app.config["MONGODB_DB"],
        sqlite_path=app.config["SQLITE_DB_PATH"],
        force_sqlite=bool(app.config.get("FORCE_SQLITE", False)),
    )
    ml_service = MLService(
        saved_models_dir=app.config["SAVED_MODELS_DIR"],
        default_model=app.config["DEFAULT_MODEL"],
        results_dir=app.config["RESULTS_DIR"],
    )
    recommendation_service = RecommendationService(
        region=app.config["DISPOSAL_RULES_REGION"]
    )
    evaluation_service = EvaluationService(results_dir=app.config["RESULTS_DIR"])

    app.extensions["db_manager"] = db_manager
    app.extensions["ml_service"] = ml_service
    app.extensions["recommendation_service"] = recommendation_service
    app.extensions["evaluation_service"] = evaluation_service

    app.register_blueprint(health_bp)
    app.register_blueprint(classify_bp)
    app.register_blueprint(history_bp)
    app.register_blueprint(dashboard_bp)

    @app.errorhandler(RequestEntityTooLarge)
    def handle_file_too_large(_err):
        max_mb = app.config.get("MAX_UPLOAD_SIZE_MB", 10)
        return (
            jsonify(
                {
                    "error": f"Uploaded file exceeds the {max_mb} MB size limit.",
                    "error_code": "FILE_TOO_LARGE",
                }
            ),
            413,
        )

    @app.errorhandler(404)
    def handle_not_found(_err):
        return jsonify({"error": "Endpoint not found.", "error_code": "NOT_FOUND"}), 404

    @app.errorhandler(405)
    def handle_method_not_allowed(_err):
        return (
            jsonify(
                {"error": "Method not allowed.", "error_code": "METHOD_NOT_ALLOWED"}
            ),
            405,
        )

    @app.errorhandler(500)
    def handle_internal_error(_err):
        return (
            jsonify(
                {
                    "error": "An unexpected server error occurred.",
                    "error_code": "INTERNAL_ERROR",
                }
            ),
            500,
        )

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=Config.PORT, debug=Config.DEBUG)
