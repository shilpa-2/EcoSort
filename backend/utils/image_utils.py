"""Image validation, decoding, and thumbnail generation utilities."""

from __future__ import annotations

import base64
import io
from typing import Tuple

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}
ALLOWED_PIL_FORMATS = {"JPEG", "PNG", "WEBP"}


class ImageValidationError(ValueError):
    """Raised when an uploaded image fails format, size, or integrity checks."""


def validate_and_decode_image(
    file_bytes: bytes,
    filename: str = "",
    max_size_bytes: int = 10 * 1024 * 1024,
) -> Tuple[np.ndarray, str, str]:
    """Validate uploaded bytes and return (rgb_ndarray, thumbnail_data_url, safe_filename)."""
    if not file_bytes:
        raise ImageValidationError("Uploaded file is empty.")

    if len(file_bytes) > max_size_bytes:
        max_mb = round(max_size_bytes / (1024 * 1024), 1)
        raise ImageValidationError(
            f"Image exceeds maximum allowed size of {max_mb} MB."
        )

    safe_name = (filename or "upload.jpg").split("/")[-1].split("\\")[-1].strip() or "upload.jpg"
    if "." in safe_name:
        ext = safe_name.rsplit(".", 1)[-1].lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise ImageValidationError(
                f"Unsupported file extension '.{ext}'. Allowed formats: JPG, JPEG, PNG, WEBP."
            )

    try:
        with Image.open(io.BytesIO(file_bytes)) as img_check:
            img_format = (img_check.format or "").upper()
            if img_format not in ALLOWED_PIL_FORMATS:
                raise ImageValidationError(
                    f"Unsupported image format '{img_format or 'unknown'}'. Allowed: JPG, JPEG, PNG, WEBP."
                )
            img_check.verify()

        with Image.open(io.BytesIO(file_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            if img.mode != "RGB":
                img = img.convert("RGB")
            # Downscale large phone/camera uploads in-place before numpy allocation
            img.thumbnail((384, 384), Image.Resampling.LANCZOS)
            rgb_array = np.array(img, dtype=np.uint8)

            img.thumbnail((240, 240), Image.Resampling.LANCZOS)
            buf = io.BytesIO()
            img.save(buf, format="JPEG", quality=82)
            thumb_b64 = base64.b64encode(buf.getvalue()).decode("ascii")
            buf.close()
            thumbnail_data_url = f"data:image/jpeg;base64,{thumb_b64}"
    except ImageValidationError:
        raise
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ImageValidationError(f"Invalid or corrupted image file: {exc}") from exc

    return rgb_array, thumbnail_data_url, safe_name
