"""Training script for EcoSort Custom CNN model on TrashNet."""

import argparse
import json
import time
from pathlib import Path

import tensorflow as tf

from ml.config import (
    BATCH_SIZE,
    CLASS_NAMES,
    DATASET_DIR,
    RESULTS_DIR,
    SAVED_MODELS_DIR,
    SPLITS_FILE,
)
from ml.preprocessing.preprocess import create_tf_dataset, load_or_create_splits
from ml.training.models_arch import build_custom_cnn


def train_custom_cnn(
    dataset_dir: Path = DATASET_DIR,
    splits_path: Path = SPLITS_FILE,
    epochs: int = 40,
    batch_size: int = BATCH_SIZE,
    learning_rate: float = 1e-3,
) -> dict:
    """Train the Custom CNN model and persist checkpoints and training history."""
    df = load_or_create_splits(dataset_dir=dataset_dir, splits_path=splits_path)

    train_ds = create_tf_dataset(
        df, split="train", preprocessing_mode="rescale", batch_size=batch_size, augment=True, shuffle=True
    )
    val_ds = create_tf_dataset(
        df, split="val", preprocessing_mode="rescale", batch_size=batch_size, augment=False, shuffle=False
    )

    SAVED_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)

    model_path = SAVED_MODELS_DIR / "custom_cnn_waste.keras"
    model = build_custom_cnn(learning_rate=learning_rate)

    callbacks = [
        tf.keras.callbacks.EarlyStopping(
            monitor="val_loss", patience=8, restore_best_weights=True, verbose=1
        ),
        tf.keras.callbacks.ModelCheckpoint(
            filepath=str(model_path), monitor="val_accuracy", save_best_only=True, verbose=1
        ),
        tf.keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss", factor=0.5, patience=4, min_lr=1e-6, verbose=1
        ),
    ]

    start_time = time.perf_counter()
    history = model.fit(train_ds, validation_data=val_ds, epochs=epochs, callbacks=callbacks)
    training_time_sec = round(time.perf_counter() - start_time, 2)

    # Save best weights if ModelCheckpoint saved an earlier epoch or ensure saved
    if not model_path.exists():
        model.save(model_path)

    history_payload = {
        "model_id": "custom_cnn",
        "model_name": "Custom CNN",
        "class_names": CLASS_NAMES,
        "preprocessing": "rescale",
        "epochs_completed": len(history.history.get("loss", [])),
        "training_time_sec": training_time_sec,
        "history": {k: [float(v) for v in vals] for k, vals in history.history.items()},
    }
    history_path = RESULTS_DIR / "custom_cnn_history.json"
    history_path.write_text(json.dumps(history_payload, indent=2))
    print(f"Custom CNN training finished in {training_time_sec}s. Saved to {model_path}")
    return history_payload


def main() -> None:
    parser = argparse.ArgumentParser(description="Train EcoSort Custom CNN on TrashNet.")
    parser.add_argument("--dataset-dir", type=Path, default=DATASET_DIR)
    parser.add_argument("--epochs", type=int, default=40)
    parser.add_argument("--batch-size", type=int, default=BATCH_SIZE)
    parser.add_argument("--lr", type=float, default=1e-3)
    args = parser.parse_args()

    train_custom_cnn(
        dataset_dir=args.dataset_dir,
        epochs=args.epochs,
        batch_size=args.batch_size,
        learning_rate=args.lr,
    )


if __name__ == "__main__":
    main()
