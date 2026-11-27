"""Dataset validation, preprocessing, stratified splitting, and tf.data pipelines."""

import argparse
import json
from pathlib import Path
from typing import Literal

import cv2
import numpy as np
import pandas as pd
from PIL import Image
from sklearn.model_selection import train_test_split
import tensorflow as tf

from ml.config import (
    BATCH_SIZE,
    CLASS_FOLDERS,
    CLASS_NAMES,
    DATASET_DIR,
    IMG_SIZE,
    PROJECT_ROOT,
    RANDOM_SEED,
    RESULTS_DIR,
    SPLITS_FILE,
)

VALID_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def validate_and_clean_dataset(
    dataset_dir: Path = DATASET_DIR,
    remove_invalid: bool = False,
) -> dict:
    """Scan all class directories, verify images via PIL and OpenCV, and log class distribution."""
    dataset_dir = Path(dataset_dir)
    if not dataset_dir.is_dir():
        raise FileNotFoundError(
            f"Dataset directory not found: {dataset_dir}. "
            "Run `python -m ml.dataset.download_trashnet` or place TrashNet class folders there."
        )

    valid_records = []
    invalid_files = []
    class_counts = {cls: 0 for cls in CLASS_NAMES}

    for idx, folder_name in enumerate(CLASS_FOLDERS):
        canonical_name = CLASS_NAMES[idx]
        cls_dir = dataset_dir / folder_name
        if not cls_dir.is_dir():
            # Also try capitalized folder name
            alt_dir = dataset_dir / canonical_name
            cls_dir = alt_dir if alt_dir.is_dir() else cls_dir

        if not cls_dir.is_dir():
            continue

        for file_path in sorted(cls_dir.iterdir()):
            if not file_path.is_file():
                continue
            if file_path.suffix.lower() not in VALID_EXTENSIONS:
                invalid_files.append({"path": str(file_path), "reason": "unsupported_extension"})
                continue

            is_valid = True
            reason = ""
            try:
                with Image.open(file_path) as img:
                    img.verify()
                cv_img = cv2.imread(str(file_path))
                if cv_img is None or cv_img.size == 0 or len(cv_img.shape) < 2:
                    is_valid = False
                    reason = "unreadable_or_empty"
            except Exception as exc:
                is_valid = False
                reason = f"corrupted: {exc}"

            if is_valid:
                resolved = file_path.resolve()
                try:
                    portable_path = resolved.relative_to(PROJECT_ROOT).as_posix()
                except ValueError:
                    portable_path = resolved.as_posix()
                valid_records.append(
                    {
                        "filepath": portable_path,
                        "label": canonical_name,
                        "label_idx": idx,
                    }
                )
                class_counts[canonical_name] += 1
            else:
                invalid_files.append({"path": str(file_path), "reason": reason})
                if remove_invalid:
                    file_path.unlink(missing_ok=True)

    return {
        "records": valid_records,
        "invalid_files": invalid_files,
        "class_distribution": class_counts,
        "total_valid": len(valid_records),
        "total_invalid": len(invalid_files),
    }


def create_stratified_splits(
    dataset_dir: Path = DATASET_DIR,
    splits_path: Path = SPLITS_FILE,
    train_ratio: float = 0.70,
    val_ratio: float = 0.15,
    test_ratio: float = 0.15,
    remove_invalid: bool = False,
) -> pd.DataFrame:
    """Create reproducible stratified train/val/test splits and save to CSV."""
    if not np.isclose(train_ratio + val_ratio + test_ratio, 1.0):
        raise ValueError("train_ratio + val_ratio + test_ratio must equal 1.0")

    scan_report = validate_and_clean_dataset(dataset_dir, remove_invalid=remove_invalid)
    df = pd.DataFrame(scan_report["records"])
    if df.empty:
        raise ValueError(f"No valid images found in {dataset_dir}")

    train_df, temp_df = train_test_split(
        df,
        test_size=(1.0 - train_ratio),
        stratify=df["label_idx"],
        random_state=RANDOM_SEED,
    )

    relative_test_ratio = test_ratio / (val_ratio + test_ratio)
    val_df, test_df = train_test_split(
        temp_df,
        test_size=relative_test_ratio,
        stratify=temp_df["label_idx"],
        random_state=RANDOM_SEED,
    )

    train_df = train_df.copy()
    val_df = val_df.copy()
    test_df = test_df.copy()

    train_df["split"] = "train"
    val_df["split"] = "val"
    test_df["split"] = "test"

    full_df = pd.concat([train_df, val_df, test_df], ignore_index=True)
    splits_path = Path(splits_path)
    splits_path.parent.mkdir(parents=True, exist_ok=True)
    full_df.to_csv(splits_path, index=False)

    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    summary = {
        "total_valid": scan_report["total_valid"],
        "total_invalid": scan_report["total_invalid"],
        "class_distribution": scan_report["class_distribution"],
        "split_counts": full_df["split"].value_counts().to_dict(),
    }
    (RESULTS_DIR / "dataset_summary.json").write_text(json.dumps(summary, indent=2))
    return full_df


def _resolve_split_filepath(raw_path: str) -> Path:
    p = Path(raw_path)
    if p.is_absolute():
        return p
    return (PROJECT_ROOT / p).resolve()


def load_or_create_splits(
    dataset_dir: Path = DATASET_DIR,
    splits_path: Path = SPLITS_FILE,
) -> pd.DataFrame:
    """Load existing split manifest if paths still exist, else generate new splits."""
    splits_path = Path(splits_path)
    if splits_path.is_file():
        df = pd.read_csv(splits_path)
        if not df.empty and _resolve_split_filepath(str(df.iloc[0]["filepath"])).exists():
            return df
    return create_stratified_splits(dataset_dir=dataset_dir, splits_path=splits_path)


def build_data_augmentation() -> tf.keras.Sequential:
    """Create training-time image augmentation layers."""
    return tf.keras.Sequential(
        [
            tf.keras.layers.RandomFlip("horizontal_and_vertical"),
            tf.keras.layers.RandomRotation(0.15),
            tf.keras.layers.RandomZoom(0.15),
            tf.keras.layers.RandomTranslation(0.08, 0.08),
            tf.keras.layers.RandomContrast(0.15),
        ],
        name="waste_data_augmentation",
    )


def _decode_and_resize(filepath: tf.Tensor, label: tf.Tensor) -> tuple[tf.Tensor, tf.Tensor]:
    raw = tf.io.read_file(filepath)
    img = tf.io.decode_image(raw, channels=3, expand_animations=False)
    img = tf.image.resize(img, IMG_SIZE, method="bilinear")
    img = tf.cast(img, tf.float32)
    return img, label


def create_tf_dataset(
    df: pd.DataFrame,
    split: Literal["train", "val", "test"],
    preprocessing_mode: Literal["rescale", "mobilenetv2"] = "mobilenetv2",
    batch_size: int = BATCH_SIZE,
    augment: bool = False,
    shuffle: bool = False,
) -> tf.data.Dataset:
    """Build a performant tf.data.Dataset for train, val, or test split."""
    sub_df = df[df["split"] == split]
    filepaths = [str(_resolve_split_filepath(str(p))) for p in sub_df["filepath"].values]
    labels = sub_df["label_idx"].values.astype(np.int32)

    ds = tf.data.Dataset.from_tensor_slices((filepaths, labels))
    ds = ds.map(_decode_and_resize, num_parallel_calls=tf.data.AUTOTUNE)
    ds = ds.cache()
    if shuffle:
        ds = ds.shuffle(buffer_size=len(sub_df), seed=RANDOM_SEED, reshuffle_each_iteration=True)
    ds = ds.batch(batch_size)

    if augment and split == "train":
        aug_layer = build_data_augmentation()
        ds = ds.map(
            lambda x, y: (aug_layer(x, training=True), y),
            num_parallel_calls=tf.data.AUTOTUNE,
        )

    if preprocessing_mode == "mobilenetv2":
        ds = ds.map(
            lambda x, y: (tf.keras.applications.mobilenet_v2.preprocess_input(x), y),
            num_parallel_calls=tf.data.AUTOTUNE,
        )
    else:
        ds = ds.map(
            lambda x, y: (x / 255.0, y),
            num_parallel_calls=tf.data.AUTOTUNE,
        )

    return ds.prefetch(tf.data.AUTOTUNE)


def preprocess_single_image_array(
    image_rgb: np.ndarray,
    preprocessing_mode: Literal["rescale", "mobilenetv2"] = "mobilenetv2",
) -> np.ndarray:
    """Preprocess an HxWx3 RGB numpy image for model inference (returns shape 1x224x224x3)."""
    resized = cv2.resize(image_rgb, IMG_SIZE, interpolation=cv2.INTER_AREA)
    arr = resized.astype(np.float32)
    arr = np.expand_dims(arr, axis=0)
    if preprocessing_mode == "mobilenetv2":
        return tf.keras.applications.mobilenet_v2.preprocess_input(arr)
    return arr / 255.0


def main() -> None:
    parser = argparse.ArgumentParser(description="Preprocess TrashNet dataset and generate splits.")
    parser.add_argument("--dataset-dir", type=Path, default=DATASET_DIR)
    parser.add_argument("--remove-invalid", action="store_true")
    args = parser.parse_args()

    df = create_stratified_splits(
        dataset_dir=args.dataset_dir,
        remove_invalid=args.remove_invalid,
    )
    print("Generated stratified splits:")
    print(df.groupby(["split", "label"]).size().unstack(fill_value=0))


if __name__ == "__main__":
    main()
