"""Model evaluation and comparison suite for Custom CNN vs MobileNetV2."""

import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    precision_recall_fscore_support,
)
import tensorflow as tf

from ml.config import (
    BATCH_SIZE,
    CLASS_NAMES,
    DATASET_DIR,
    MODEL_REGISTRY,
    RESULTS_DIR,
    SAVED_MODELS_DIR,
    SPLITS_FILE,
)
from ml.preprocessing.preprocess import create_tf_dataset, load_or_create_splits


def resolve_model_file(model_id: str, saved_models_dir: Path = SAVED_MODELS_DIR) -> Path | None:
    """Find the saved .keras or .h5 artifact for a model_id."""
    meta = MODEL_REGISTRY.get(model_id)
    if not meta:
        return None
    candidates = [meta["filename"], *meta.get("legacy_filenames", [])]
    for fname in candidates:
        path = saved_models_dir / fname
        if path.is_file():
            return path
    return None


def _plot_confusion_matrix(cm: np.ndarray, model_name: str, output_path: Path) -> None:
    plt.figure(figsize=(8, 6), dpi=150)
    sns.heatmap(
        cm,
        annot=True,
        fmt="d",
        cmap="Greens",
        xticklabels=CLASS_NAMES,
        yticklabels=CLASS_NAMES,
        cbar=True,
    )
    plt.title(f"Confusion Matrix — {model_name}", fontsize=13, fontweight="bold")
    plt.xlabel("Predicted Label", fontsize=11)
    plt.ylabel("True Label", fontsize=11)
    plt.tight_layout()
    plt.savefig(output_path)
    plt.close()


def _plot_training_curves(history_dict: dict, model_name: str, output_path: Path) -> None:
    epochs = list(range(1, len(history_dict.get("loss", [])) + 1))
    if not epochs:
        return

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.5), dpi=150)

    ax1.plot(epochs, history_dict.get("accuracy", []), label="Train Accuracy", color="#14532D", linewidth=2)
    ax1.plot(epochs, history_dict.get("val_accuracy", []), label="Val Accuracy", color="#10B981", linewidth=2, linestyle="--")
    ax1.set_title(f"{model_name} — Accuracy")
    ax1.set_xlabel("Epoch")
    ax1.set_ylabel("Accuracy")
    ax1.legend()
    ax1.grid(alpha=0.25)

    ax2.plot(epochs, history_dict.get("loss", []), label="Train Loss", color="#14532D", linewidth=2)
    ax2.plot(epochs, history_dict.get("val_loss", []), label="Val Loss", color="#EF4444", linewidth=2, linestyle="--")
    ax2.set_title(f"{model_name} — Loss")
    ax2.set_xlabel("Epoch")
    ax2.set_ylabel("Loss")
    ax2.legend()
    ax2.grid(alpha=0.25)

    plt.tight_layout()
    plt.savefig(output_path)
    plt.close(fig)


def evaluate_single_model(
    model_id: str,
    test_df: pd.DataFrame,
    saved_models_dir: Path = SAVED_MODELS_DIR,
    results_dir: Path = RESULTS_DIR,
    batch_size: int = BATCH_SIZE,
) -> dict | None:
    """Evaluate one trained model on the shared test split and return measured metrics."""
    model_path = resolve_model_file(model_id, saved_models_dir)
    if model_path is None:
        return None

    meta = MODEL_REGISTRY[model_id]
    model = tf.keras.models.load_model(model_path, compile=False)

    test_ds = create_tf_dataset(
        test_df,
        split="test",
        preprocessing_mode=meta["preprocessing"],
        batch_size=batch_size,
        augment=False,
        shuffle=False,
    )

    y_true = []
    batch_inputs = []
    for x_batch, y_batch in test_ds:
        batch_inputs.append(x_batch.numpy())
        y_true.extend(y_batch.numpy().tolist())

    if not batch_inputs:
        raise ValueError("Test dataset split is empty.")

    x_all = np.concatenate(batch_inputs, axis=0)
    y_true_arr = np.array(y_true, dtype=np.int32)

    # Warmup pass before timing inference
    _ = model.predict(x_all[:1], verbose=0)

    # Single-image latency measurement (up to 100 images for stable mean ms/img)
    sample_count = min(len(x_all), 100)
    t0 = time.perf_counter()
    for i in range(sample_count):
        _ = model.predict(x_all[i : i + 1], verbose=0)
    total_single_sec = time.perf_counter() - t0
    avg_inference_ms = round((total_single_sec / sample_count) * 1000.0, 2)

    # Full test set predictions
    t_batch = time.perf_counter()
    probs = model.predict(x_all, batch_size=batch_size, verbose=0)
    batch_sec = time.perf_counter() - t_batch
    y_pred_arr = np.argmax(probs, axis=1)

    accuracy = float(accuracy_score(y_true_arr, y_pred_arr))
    prec_macro, rec_macro, f1_macro, _ = precision_recall_fscore_support(
        y_true_arr, y_pred_arr, average="macro", zero_division=0
    )
    prec_weighted, rec_weighted, f1_weighted, _ = precision_recall_fscore_support(
        y_true_arr, y_pred_arr, average="weighted", zero_division=0
    )

    cm = confusion_matrix(y_true_arr, y_pred_arr, labels=list(range(len(CLASS_NAMES))))
    report_dict = classification_report(
        y_true_arr,
        y_pred_arr,
        labels=list(range(len(CLASS_NAMES))),
        target_names=CLASS_NAMES,
        output_dict=True,
        zero_division=0,
    )

    model_size_mb = round(model_path.stat().st_size / (1024 * 1024), 2)
    total_params = int(model.count_params())

    # Training history if available
    history_path = results_dir / f"{model_id}_history.json"
    training_time_sec = None
    training_curves = []
    epochs_completed = None
    if history_path.is_file():
        hist_json = json.loads(history_path.read_text())
        training_time_sec = hist_json.get("training_time_sec")
        epochs_completed = hist_json.get("epochs_completed")
        hist = hist_json.get("history", {})
        num_epochs = len(hist.get("loss", []))
        for ep in range(num_epochs):
            training_curves.append(
                {
                    "epoch": ep + 1,
                    "accuracy": round(float(hist["accuracy"][ep]), 4) if ep < len(hist.get("accuracy", [])) else None,
                    "val_accuracy": round(float(hist["val_accuracy"][ep]), 4) if ep < len(hist.get("val_accuracy", [])) else None,
                    "loss": round(float(hist["loss"][ep]), 4) if ep < len(hist.get("loss", [])) else None,
                    "val_loss": round(float(hist["val_loss"][ep]), 4) if ep < len(hist.get("val_loss", [])) else None,
                }
            )
        _plot_training_curves(
            hist, meta["name"], results_dir / f"training_curves_{model_id}.png"
        )

    _plot_confusion_matrix(cm, meta["name"], results_dir / f"confusion_matrix_{model_id}.png")

    per_class = []
    for cls_name in CLASS_NAMES:
        cls_metrics = report_dict.get(cls_name, {})
        per_class.append(
            {
                "category": cls_name,
                "precision": round(float(cls_metrics.get("precision", 0.0)), 4),
                "recall": round(float(cls_metrics.get("recall", 0.0)), 4),
                "f1_score": round(float(cls_metrics.get("f1-score", 0.0)), 4),
                "support": int(cls_metrics.get("support", 0)),
            }
        )

    return {
        "model_id": model_id,
        "model_name": meta["name"],
        "model_file": model_path.name,
        "preprocessing": meta["preprocessing"],
        "test_samples": int(len(y_true_arr)),
        "accuracy": round(accuracy, 4),
        "precision_macro": round(float(prec_macro), 4),
        "recall_macro": round(float(rec_macro), 4),
        "f1_macro": round(float(f1_macro), 4),
        "precision_weighted": round(float(prec_weighted), 4),
        "recall_weighted": round(float(rec_weighted), 4),
        "f1_weighted": round(float(f1_weighted), 4),
        "training_time_sec": training_time_sec,
        "epochs_completed": epochs_completed,
        "avg_inference_time_ms": avg_inference_ms,
        "batch_eval_time_sec": round(batch_sec, 3),
        "model_size_mb": model_size_mb,
        "total_parameters": total_params,
        "confusion_matrix": cm.tolist(),
        "per_class_metrics": per_class,
        "training_curves": training_curves,
    }


def evaluate_all_models(
    dataset_dir: Path = DATASET_DIR,
    splits_path: Path = SPLITS_FILE,
    saved_models_dir: Path = SAVED_MODELS_DIR,
    results_dir: Path = RESULTS_DIR,
    batch_size: int = BATCH_SIZE,
) -> dict:
    """Evaluate all available trained models on the same test set and save summary files."""
    df = load_or_create_splits(dataset_dir=dataset_dir, splits_path=splits_path)
    results_dir.mkdir(parents=True, exist_ok=True)

    evaluated = {}
    csv_rows = []

    for model_id in MODEL_REGISTRY:
        metrics = evaluate_single_model(
            model_id=model_id,
            test_df=df,
            saved_models_dir=saved_models_dir,
            results_dir=results_dir,
            batch_size=batch_size,
        )
        if metrics is not None:
            evaluated[model_id] = metrics
            csv_rows.append(
                {
                    "model_id": metrics["model_id"],
                    "model_name": metrics["model_name"],
                    "test_samples": metrics["test_samples"],
                    "accuracy": metrics["accuracy"],
                    "precision_macro": metrics["precision_macro"],
                    "recall_macro": metrics["recall_macro"],
                    "f1_macro": metrics["f1_macro"],
                    "precision_weighted": metrics["precision_weighted"],
                    "recall_weighted": metrics["recall_weighted"],
                    "f1_weighted": metrics["f1_weighted"],
                    "training_time_sec": metrics["training_time_sec"],
                    "avg_inference_time_ms": metrics["avg_inference_time_ms"],
                    "model_size_mb": metrics["model_size_mb"],
                    "total_parameters": metrics["total_parameters"],
                }
            )

    summary = {
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "dataset_source": "TrashNet",
        "class_names": CLASS_NAMES,
        "models": evaluated,
    }

    (results_dir / "evaluation_summary.json").write_text(json.dumps(summary, indent=2))
    if csv_rows:
        pd.DataFrame(csv_rows).to_csv(results_dir / "evaluation_comparison.csv", index=False)

    print(f"Evaluation complete. Evaluated models: {list(evaluated.keys())}")
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate trained waste classification models.")
    parser.add_argument("--dataset-dir", type=Path, default=DATASET_DIR)
    parser.add_argument("--batch-size", type=int, default=BATCH_SIZE)
    args = parser.parse_args()

    evaluate_all_models(dataset_dir=args.dataset_dir, batch_size=args.batch_size)


if __name__ == "__main__":
    main()
