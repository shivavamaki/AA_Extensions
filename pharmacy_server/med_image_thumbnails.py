"""Generate print-size medication thumbnails without modifying original photos."""
import hashlib
import io
import threading
from functools import lru_cache
from pathlib import Path
import med_image_windows

try:
    from PIL import Image, ImageOps
except ImportError:
    Image = ImageOps = None

SIZE = 512
THUMB_VERSION = 'webp512-v1' if Image is not None else 'native512-v1'
_ENCODE_LOCKS = tuple(threading.Lock() for _ in range(16))


def source_version(path):
    stat = Path(path).stat()
    fingerprint = f'{Path(path).name}:{stat.st_mtime_ns}:{stat.st_size}'
    return hashlib.sha256(fingerprint.encode('utf-8')).hexdigest()[:32]


@lru_cache(maxsize=256)
def _encode(path, version):
    result = None
    if Image is not None:
        try:
            with Image.open(path) as source:
                image = ImageOps.exif_transpose(source)
                # Preserve transparent product pictures and correct EXIF orientation.
                mode = 'RGBA' if 'A' in image.getbands() or 'transparency' in image.info else 'RGB'
                image = image.convert(mode)
                image.thumbnail((SIZE, SIZE), Image.Resampling.LANCZOS)
                output = io.BytesIO()
                image.save(output, format='WEBP', quality=85, method=4)
                result = (output.getvalue(), 'image/webp')
        except (OSError, ValueError, Image.DecompressionBombError):
            pass
    if result is None:
        result = med_image_windows.thumbnail(path, SIZE)
    if result is None:
        raise OSError('Medication image could not be converted')
    if source_version(path) != version:
        raise OSError('Medication image changed during conversion')
    return result


def thumbnail(path, version):
    """Cache recent encodings by source version; callers can serve the original."""
    try:
        name = str(path)
        # Avoid duplicate conversions when several sheets request the same
        # medicine while still allowing different photos to encode in parallel.
        with _ENCODE_LOCKS[hash(name) % len(_ENCODE_LOCKS)]:
            return _encode(name, version)
    except (OSError, ValueError):
        return None
