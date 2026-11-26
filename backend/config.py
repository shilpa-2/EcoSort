"""Backend application configuration loaded from environment variables."""

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent

# Load .env from project root if present
load_dotenv(PROJECT_ROOT / ".env")


def _resolve_path(raw_value: str, default_rel: str) -> Path:
    candidate = Path(raw_value) if raw_value else Path(default_rel)
    if candidate.is_absolute():
        return candidate
    return (PROJECT_ROOT / candidate).resolve()


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "ecosort-dev-secret-key")
    FLASK_ENV = os.getenv("FLASK_ENV", "development")
    DEBUG = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    PORT = int(os.getenv("PORT", "5001"))

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    MONGODB_DB = os.getenv("MONGODB_DB", "ecosort_ai")
    SQLITE_DB_PATH = _resolve_path(
        os.getenv("SQLITE_DB_PATH", ""), "backend/database/ecosort_history.db"
    )

    MAX_UPLOAD_SIZE_MB = int(os.getenv("MAX_UPLOAD_SIZE_MB", "10"))
    MAX_CONTENT_LENGTH = MAX_UPLOAD_SIZE_MB * 1024 * 1024
    ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}

    SAVED_MODELS_DIR = _resolve_path(
        os.getenv("SAVED_MODELS_DIR", ""), "saved_models"
    )
    RESULTS_DIR = _resolve_path(os.getenv("RESULTS_DIR", ""), "results")
    DEFAULT_MODEL = os.getenv("DEFAULT_MODEL", "mobilenetv2")
    DISPOSAL_RULES_REGION = os.getenv("DISPOSAL_RULES_REGION", "default")
