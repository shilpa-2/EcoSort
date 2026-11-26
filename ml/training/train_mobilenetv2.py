"""Training script for EcoSort MobileNetV2 Transfer Learning model on TrashNet."""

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
from ml.training.models_arch import build_mobilenetv2


def train_mobilenetv2(
    dataset_dir: Path = DATASET_DIR,
    splits_path: Path = SPLITS_FILE,
    warmup_epochs: int = 12,
    fine_tune_epochs: int = 20,
    fine_tune_at: int = 100,
    batch_size: int = BATCH_SIZE,
    learning_rate: float = 1e-3,
    fine_tune_lr: float = 1e-4,
) -> dict:
    """Two-phase MobileNetV2 transfer learning: frozen head warmup + upper-block fine-tuning."""
    df = load_or_create_splits(dataset_dir=dataset_dir, splits_path=splits_path)

    train_ds = create_tf_dataset(
        df, split="train", preprocessing_mode="mobilenetv2", batch_size=batch_size, augment=True, shuffle=True
    )
    val_ds = create_tf_dataset(
        df, split="val", preprocessing_mode="mobilenetv2", batch_size=batch_size, augment=False, shuffle=False
    )

    SAVED_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)

    model_path = SAVED_MODELS_DIR / "mobilenetv2_waste.keras"
    model = build_mobilenetv2(learning_rate=learning_rate, trainable_backbone=False)

    callbacks_phase1 = [
        tf.keras.callbacks.EarlyStopping(
            monitor="val_loss", patience=5, restore_best_weights=True, verbose=1
        ),
        tf.keras.callbacks.ModelCheckpoint(
            filepath=str(model_path), monitor="val_accuracy", save_best_only=True, verbose=1
        ),
        tf.keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss", factor=0.5, patience=3, min_lr=1e-6, verbose=1
        ),
    ]

    start_time = time.perf_counter()
    print("Phase 1: Training classification head with frozen MobileNetV2 backbone...")
    history_1 = model.fit(train_ds, validation_data=val_ds, epochs=warmup_epochs, callbacks=callbacks_phase1)

    combined_history = {k: [float(v) for v in vals] for k, vals in history_1.history.items()}

    if fine_tune_epochs > 0:
        print(f"Phase 2: Fine-tuning MobileNetV2 layers from index {fine_tune_at} onward...")
        for layer in model.layers:
            layer.trainable = True
        for layer in model.layers[:fine_tune_at]:
            layer.trainable = False
        # Keep BatchNorm layers frozen during fine-tuning for stability
        for layer in model.layers:
            if isinstance(layer, tf.keras.layers.BatchNormalization):
                layer.trainable = False

        model.compile(
            optimizer=tf.keras.optimizers.Adam(learning_rate=fine_tune_lr),
            loss="sparse_categorical_crossentropy",
            metrics=["accuracy"],
        )

        callbacks_phase2 = [
            tf.keras.callbacks.EarlyStopping(
                monitor="val_loss", patience=6, restore_best_weights=True, verbose=1
            ),
            tf.keras.callbacks.ModelCheckpoint(
                filepath=str(model_path), monitor="val_accuracy", save_best_only=True, verbose=1
            ),
            tf.keras.callbacks.ReduceLROnPlateau(
                monitor="val_loss", factor=0.5, patience=3, min_lr=1e-7, verbose=1
            ),
        ]

        history_2 = model.fit(
            train_ds,
            validation_data=val_ds,
            epochs=fine_tune_epochs,
            callbacks=callbacks_phase2,
        )
        for k, vals in history_2.history.items():
            combined_history.setdefault(k, []).extend([float(v) for v in vals])

    training_time_sec = round(time.perf_counter() - start_time, 2)
    if not model_path.exists():
        model.save(model_path)

    history_payload = {
        "model_id": "mobilenetv2",
        "model_name": "MobileNetV2 (Transfer Learning)",
        "class_names": CLASS_NAMES,
        "preprocessing": "mobilenetv2",
        "epochs_completed": len(combined_history.get("loss", [])),
        "training_time_sec": training_time_sec,
        "history": combined_history,
    }
    history_path = RESULTS_DIR / "mobilenetv2_history.json"
    history_path.write_text(json.dumps(history_payload, indent=2))
    print(f"MobileNetV2 training finished in {training_time_sec}s. Saved to {model_path}")
    return history_payload


def main() -> None:
    parser = argparse.ArgumentParser(description="Train EcoSort MobileNetV2 on TrashNet.")
    parser.add_argument("--dataset-dir", type=Path, default=DATASET_DIR)
    parser.add_argument("--warmup-epochs", type=int, default=12)
    parser.add_argument("--fine-tune-epochs", type=int, default=20)
    parser.add_argument("--batch-size", type=int, default=BATCH_SIZE)
    args = parser.parse_args()

    train_mobilenetv2(
        dataset_dir=args.dataset_dir,
        warmup_epochs=args.warmup_epochs,
        fine_tune_epochs=args.fine_tune_epochs,
        batch_size=args.batch_size,
    )


if __name__ == "__main__":
    main()
