"""Central configuration for the EcoSort AI ML pipeline."""

from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
ML_DIR = Path(__file__).resolve().parent
DATASET_DIR = ML_DIR / "dataset" / "trashnet"
SPLITS_FILE = ML_DIR / "dataset" / "splits.csv"
SAVED_MODELS_DIR = PROJECT_ROOT / "saved_models"
RESULTS_DIR = PROJECT_ROOT / "results"

CLASS_NAMES = [
    "Cardboard",
    "Glass",
    "Metal",
    "Paper",
    "Plastic",
    "Trash",
]

CLASS_FOLDERS = [c.lower() for c in CLASS_NAMES]
NUM_CLASSES = len(CLASS_NAMES)
IMG_SIZE = (224, 224)
IMG_SHAPE = (224, 224, 3)
BATCH_SIZE = 32
RANDOM_SEED = 42

MODEL_REGISTRY = {
    "mobilenetv2": {
        "id": "mobilenetv2",
        "name": "MobileNetV2 (Transfer Learning)",
        "filename": "mobilenetv2_waste.keras",
        "legacy_filenames": ["mobilenetv2_waste.h5", "mobilenetv2.keras", "mobilenetv2.h5"],
        "preprocessing": "mobilenetv2",
        "description": "Depthwise-separable CNN pre-trained on ImageNet and fine-tuned on TrashNet.",
    },
    "custom_cnn": {
        "id": "custom_cnn",
        "name": "Custom CNN (Baseline)",
        "filename": "custom_cnn_waste.keras",
        "legacy_filenames": ["custom_cnn_waste.h5", "custom_cnn.keras", "custom_cnn.h5"],
        "preprocessing": "rescale",
        "description": "Original 4-block Convolutional Neural Network baseline trained from scratch on 224x224 waste images.",
    },
    "custom_cnn_improved": {
        "id": "custom_cnn_improved",
        "name": "Custom CNN (Improved)",
        "filename": "custom_cnn_improved.keras",
        "legacy_filenames": [],
        "preprocessing": "rescale",
        "description": "Lightweight 5-block depthwise-separable CNN with BatchNorm, L2 regularization, and balanced class weights.",
    },
}


def resolve_model_file(model_id: str, saved_models_dir: Path = SAVED_MODELS_DIR) -> Path | None:
    """Find the saved .keras or .h5 artifact for a model_id without importing TensorFlow."""
    meta = MODEL_REGISTRY.get(model_id)
    if not meta:
        return None
    candidates = [meta["filename"], *meta.get("legacy_filenames", [])]
    for fname in candidates:
        path = Path(saved_models_dir) / fname
        if path.is_file():
            return path
    return None
