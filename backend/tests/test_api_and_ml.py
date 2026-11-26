"""Integration and unit tests for EcoSort AI Backend APIs and ML/Grad-CAM pipeline."""

from __future__ import annotations

import io
import json
import sys
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app import create_app
from ml.training.models_arch import build_custom_cnn, build_mobilenetv2
from ml.gradcam.gradcam import generate_gradcam


def _make_test_image_bytes(fmt: str = "PNG", color=(34, 139, 34)) -> bytes:
    img = Image.new("RGB", (256, 256), color=color)
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


@pytest.fixture()
def tmp_env(tmp_path):
    models_dir = tmp_path / "saved_models"
    results_dir = tmp_path / "results"
    db_path = tmp_path / "test_history.db"
    models_dir.mkdir(parents=True, exist_ok=True)
    results_dir.mkdir(parents=True, exist_ok=True)
    return {
        "SAVED_MODELS_DIR": models_dir,
        "RESULTS_DIR": results_dir,
        "SQLITE_DB_PATH": db_path,
        "FORCE_SQLITE": True,
        "TESTING": True,
    }


def test_health_and_unconfigured_model(tmp_env):
    app = create_app(tmp_env)
    client = app.test_client()

    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.get_json()
    assert body["status"] == "ok"
    assert body["model_available"] is False
    assert body["database"]["backend"] == "sqlite"

    # Classification without a trained model and without simulate=true must return 503
    res_cls = client.post(
        "/api/classify",
        data={"image": (io.BytesIO(_make_test_image_bytes("JPEG")), "bottle.jpg")},
        content_type="multipart/form-data",
    )
    assert res_cls.status_code == 503
    err = res_cls.get_json()
    assert err["error_code"] == "MODEL_NOT_CONFIGURED"


def test_invalid_file_rejection(tmp_env):
    app = create_app(tmp_env)
    client = app.test_client()

    res = client.post(
        "/api/classify",
        data={"image": (io.BytesIO(b"not-an-image"), "evil.txt")},
        content_type="multipart/form-data",
    )
    assert res.status_code == 400
    assert res.get_json()["error_code"] == "INVALID_IMAGE"

    res_corrupt = client.post(
        "/api/classify",
        data={"image": (io.BytesIO(b"corrupt-bytes"), "broken.png")},
        content_type="multipart/form-data",
    )
    assert res_corrupt.status_code == 400
    assert res_corrupt.get_json()["error_code"] == "INVALID_IMAGE"


def test_simulated_demo_history_and_dashboard_flow(tmp_env):
    app = create_app(tmp_env)
    client = app.test_client()

    # Empty dashboard check
    dash_empty = client.get("/api/dashboard").get_json()
    assert dash_empty["total_classified"] == 0
    assert dash_empty["most_frequent_category"] is None

    # Classify in explicit simulated demo mode with strict region & high threshold
    res = client.post(
        "/api/classify",
        data={
            "image": (io.BytesIO(_make_test_image_bytes("WEBP")), "sample.webp"),
            "simulate": "true",
            "region": "eu_deposit_return",
            "confidence_threshold": "99.9",
        },
        content_type="multipart/form-data",
    )
    assert res.status_code == 200
    data = res.get_json()
    assert data["prediction"]["simulated"] is True
    assert data["prediction"]["low_confidence_warning"] is True
    assert data["recommendation"]["region"] == "eu_deposit_return"
    assert data["gradcam"]["available"] is False
    assert len(data["prediction"]["all_scores"]) == 6
    assert data["recommendation"]["category"] == data["prediction"]["predicted_category"]

    record_id = data["id"]

    # Dashboard reflects real DB record & environmental estimate
    dash = client.get("/api/dashboard").get_json()
    assert dash["total_classified"] == 1
    assert dash["most_frequent_category"] == data["prediction"]["predicted_category"]
    assert "environmental_impact" in dash

    # Export CSV & JSON endpoints
    csv_res = client.get("/api/history/export?format=csv")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.content_type
    assert "sample.webp" in csv_res.get_data(as_text=True)

    json_res = client.get("/api/history/export?format=json")
    assert json_res.status_code == 200
    assert len(json_res.get_json()) == 1

    # History search & delete
    hist = client.get(f"/api/history?category={data['prediction']['predicted_category']}").get_json()
    assert hist["total"] == 1
    assert hist["items"][0]["id"] == record_id

    del_res = client.delete(f"/api/history/{record_id}")
    assert del_res.status_code == 200
    assert client.get("/api/dashboard").get_json()["total_classified"] == 0


def test_real_keras_inference_and_gradcam(tmp_env):
    # Save a real CustomCNN Keras model in tmp saved_models and verify full inference + Grad-CAM
    model = build_custom_cnn()
    model_path = tmp_env["SAVED_MODELS_DIR"] / "custom_cnn_waste.keras"
    model.save(model_path)

    app = create_app({**tmp_env, "DEFAULT_MODEL": "custom_cnn"})
    client = app.test_client()

    info = client.get("/api/model-info").get_json()
    assert info["model_available"] is True

    res = client.post(
        "/api/classify",
        data={
            "image": (io.BytesIO(_make_test_image_bytes("PNG", (20, 120, 210))), "can.png"),
            "model_id": "custom_cnn",
        },
        content_type="multipart/form-data",
    )
    assert res.status_code == 200
    payload = res.get_json()
    assert payload["prediction"]["simulated"] is False
    assert payload["prediction"]["model_id"] == "custom_cnn"
    assert payload["gradcam"]["available"] is True
    assert payload["gradcam"]["heatmap_image"].startswith("data:image/png;base64,")
    assert payload["gradcam"]["overlay_image"].startswith("data:image/png;base64,")

    # Standalone /api/gradcam endpoint
    g_res = client.post(
        "/api/gradcam",
        data={
            "image": (io.BytesIO(_make_test_image_bytes("JPEG")), "can.jpg"),
            "model_id": "custom_cnn",
            "alpha": "0.5",
        },
        content_type="multipart/form-data",
    )
    assert g_res.status_code == 200
    assert g_res.get_json()["available"] is True

    # Test MobileNetV2 graph Grad-CAM compatibility (weights=None so no network needed in unit test)
    mn_model = build_mobilenetv2(weights=None)
    dummy_rgb = np.full((224, 224, 3), 128, dtype=np.uint8)
    mn_cam = generate_gradcam(mn_model, dummy_rgb, preprocessing_mode="mobilenetv2")
    assert mn_cam["available"] is True
    assert mn_cam["target_layer"] == "out_relu"


def test_disposal_guide_and_empty_evaluation(tmp_env):
    app = create_app(tmp_env)
    client = app.test_client()

    guide = client.get("/api/disposal-guide").get_json()
    assert len(guide["categories"]) == 6

    ev = client.get("/api/evaluation").get_json()
    assert ev["available"] is False


def test_preprocessing_and_evaluation_pipeline(tmp_path):
    from ml.config import CLASS_FOLDERS
    from ml.preprocessing.preprocess import create_stratified_splits
    from ml.evaluation.evaluate_models import evaluate_all_models

    ds_dir = tmp_path / "trashnet"
    for idx, cls_folder in enumerate(CLASS_FOLDERS):
        cls_dir = ds_dir / cls_folder
        cls_dir.mkdir(parents=True)
        for j in range(4):
            img = Image.new("RGB", (64, 64), color=(idx * 35, j * 40, 120))
            img.save(cls_dir / f"sample_{j}.jpg", format="JPEG")

    splits_csv = tmp_path / "splits.csv"
    df = create_stratified_splits(
        dataset_dir=ds_dir,
        splits_path=splits_csv,
        train_ratio=0.5,
        val_ratio=0.25,
        test_ratio=0.25,
    )
    assert len(df) == 24
    assert set(df["split"].unique()) == {"train", "val", "test"}

    models_dir = tmp_path / "saved_models"
    results_dir = tmp_path / "results"
    models_dir.mkdir()
    results_dir.mkdir()

    model = build_custom_cnn()
    model.save(models_dir / "custom_cnn_waste.keras")

    summary = evaluate_all_models(
        dataset_dir=ds_dir,
        splits_path=splits_csv,
        saved_models_dir=models_dir,
        results_dir=results_dir,
        batch_size=4,
    )
    assert "custom_cnn" in summary["models"]
    assert (results_dir / "evaluation_summary.json").is_file()
    assert (results_dir / "evaluation_comparison.csv").is_file()
    assert (results_dir / "confusion_matrix_custom_cnn.png").is_file()

