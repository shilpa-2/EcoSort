"""Standalone evaluator for the retrained Custom CNN without overwriting prior results."""

from datetime import datetime, timezone
import json
import time
from pathlib import Path

import numpy as np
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
    RESULTS_DIR,
    SAVED_MODELS_DIR,
    SPLITS_FILE,
)
from ml.evaluation.evaluate_models import _plot_confusion_matrix, _plot_training_curves
from ml.preprocessing.preprocess import create_tf_dataset, load_or_create_splits


def evaluate_retrained_custom_cnn(
    model_path: Path = SAVED_MODELS_DIR / "custom_cnn_retrained.keras",
    history_path: Path = RESULTS_DIR / "custom_cnn_retrained_history.json",
    output_json: Path = RESULTS_DIR / "custom_cnn_retrained_evaluation.json",
    cm_png: Path = RESULTS_DIR / "confusion_matrix_custom_cnn_retrained.png",
    curves_png: Path = RESULTS_DIR / "training_curves_custom_cnn_retrained.png",
) -> dict:
    """Evaluate retrained Custom CNN on the shared TrashNet test split and save separately."""
    if not model_path.is_file():
        raise FileNotFoundError(f"Retrained model not found: {model_path}")

    df = load_or_create_splits(dataset_dir=DATASET_DIR, splits_path=SPLITS_FILE)
    model = tf.keras.models.load_model(model_path, compile=False)

    test_ds = create_tf_dataset(
        df,
        split="test",
        preprocessing_mode="rescale",
        batch_size=BATCH_SIZE,
        augment=False,
        shuffle=False,
    )

    y_true = []
    batch_inputs = []
    for x_batch, y_batch in test_ds:
        batch_inputs.append(x_batch.numpy())
        y_true.extend(y_batch.numpy().tolist())

    x_all = np.concatenate(batch_inputs, axis=0)
    y_true_arr = np.array(y_true, dtype=np.int32)

    # Warmup + single-image latency measurement
    _ = model.predict(x_all[:1], verbose=0)
    sample_count = min(len(x_all), 100)
    t0 = time.perf_counter()
    for i in range(sample_count):
        _ = model.predict(x_all[i : i + 1], verbose=0)
    avg_inference_ms = round(((time.perf_counter() - t0) / sample_count) * 1000.0, 2)

    t_batch = time.perf_counter()
    probs = model.predict(x_all, batch_size=BATCH_SIZE, verbose=0)
    batch_sec = round(time.perf_counter() - t_batch, 3)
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

    training_time_sec = None
    epochs_completed = None
    training_curves = []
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
                    "accuracy": round(float(hist["accuracy"][ep]), 4),
                    "val_accuracy": round(float(hist["val_accuracy"][ep]), 4),
                    "loss": round(float(hist["loss"][ep]), 4),
                    "val_loss": round(float(hist["val_loss"][ep]), 4),
                }
            )
        _plot_training_curves(hist, "Custom CNN (Retrained)", curves_png)

    _plot_confusion_matrix(cm, "Custom CNN (Retrained)", cm_png)

    per_class = [
        {
            "category": cls_name,
            "precision": round(float(report_dict[cls_name]["precision"]), 4),
            "recall": round(float(report_dict[cls_name]["recall"]), 4),
            "f1_score": round(float(report_dict[cls_name]["f1-score"]), 4),
            "support": int(report_dict[cls_name]["support"]),
        }
        for cls_name in CLASS_NAMES
    ]

    result = {
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "dataset_source": "TrashNet",
        "split_file": "ml/dataset/splits.csv",
        "model_id": "custom_cnn_retrained",
        "model_name": "Custom CNN (Retrained)",
        "model_file": model_path.name,
        "preprocessing": "rescale",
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
        "batch_eval_time_sec": batch_sec,
        "model_size_mb": round(model_path.stat().st_size / (1024 * 1024), 2),
        "total_parameters": int(model.count_params()),
        "confusion_matrix": cm.tolist(),
        "per_class_metrics": per_class,
        "training_curves": training_curves,
    }

    output_json.write_text(json.dumps(result, indent=2))
    print(
        f"Retrained Custom CNN Evaluation: accuracy={result['accuracy']}, "
        f"macro_f1={result['f1_macro']} -> saved to {output_json}"
    )
    return result


if __name__ == "__main__":
    evaluate_retrained_custom_cnn()
