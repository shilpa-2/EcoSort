"""TrashNet dataset setup, download helper, and directory verification.

TrashNet (Gary Thung & Mindy Yang) contains 2,527 images across 6 classes:
cardboard, glass, metal, paper, plastic, trash.
"""

import argparse
import io
import os
import shutil
import zipfile
from pathlib import Path
from urllib.request import urlretrieve

from ml.config import CLASS_FOLDERS, DATASET_DIR

TRASHNET_ZIP_URL = (
    "https://github.com/garythung/trashnet/raw/master/data/dataset-resized.zip"
)


def verify_dataset_structure(dataset_dir: Path = DATASET_DIR) -> dict:
    """Verify that all 6 expected class folders exist and count image files."""
    valid_exts = {".jpg", ".jpeg", ".png", ".webp"}
    counts = {}
    missing = []

    for cls_name in CLASS_FOLDERS:
        cls_dir = dataset_dir / cls_name
        if not cls_dir.is_dir():
            missing.append(cls_name)
            counts[cls_name] = 0
            continue
        files = [
            f
            for f in cls_dir.iterdir()
            if f.is_file() and f.suffix.lower() in valid_exts
        ]
        counts[cls_name] = len(files)

    return {
        "dataset_dir": str(dataset_dir),
        "exists": dataset_dir.is_dir(),
        "missing_classes": missing,
        "counts": counts,
        "total_images": sum(counts.values()),
    }


def download_and_extract_trashnet(target_dir: Path = DATASET_DIR) -> None:
    """Download TrashNet dataset-resized.zip from the official repository and extract."""
    target_dir = Path(target_dir)
    target_dir.mkdir(parents=True, exist_ok=True)
    zip_path = target_dir.parent / "dataset-resized.zip"

    print(f"Downloading TrashNet from {TRASHNET_ZIP_URL} ...")
    urlretrieve(TRASHNET_ZIP_URL, zip_path)
    print(f"Downloaded to {zip_path}. Extracting...")

    with zipfile.ZipFile(zip_path, "r") as zf:
        zf.extractall(target_dir.parent)

    extracted_dir = target_dir.parent / "dataset-resized"
    if extracted_dir.is_dir():
        for cls_name in CLASS_FOLDERS:
            src_cls = extracted_dir / cls_name
            dst_cls = target_dir / cls_name
            if src_cls.is_dir():
                if dst_cls.exists():
                    shutil.rmtree(dst_cls)
                shutil.move(str(src_cls), str(dst_cls))
        shutil.rmtree(extracted_dir, ignore_errors=True)

    macosx_dir = target_dir.parent / "__MACOSX"
    if macosx_dir.exists():
        shutil.rmtree(macosx_dir, ignore_errors=True)

    if zip_path.exists():
        zip_path.unlink()

    summary = verify_dataset_structure(target_dir)
    print("Dataset verification:", summary)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Download or verify the TrashNet waste classification dataset."
    )
    parser.add_argument(
        "--dataset-dir",
        type=Path,
        default=DATASET_DIR,
        help="Target directory for class subfolders (cardboard, glass, metal, paper, plastic, trash).",
    )
    parser.add_argument(
        "--verify-only",
        action="store_true",
        help="Only verify existing dataset directory without downloading.",
    )
    args = parser.parse_args()

    if args.verify_only:
        report = verify_dataset_structure(args.dataset_dir)
        print(report)
        return

    download_and_extract_trashnet(args.dataset_dir)


if __name__ == "__main__":
    main()
