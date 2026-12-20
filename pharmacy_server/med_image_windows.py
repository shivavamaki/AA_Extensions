"""Windows GDI+ thumbnail encoder for servers without Pillow."""
import atexit
import ctypes as C
import os
import tempfile
import uuid
from pathlib import Path


class _Guid(C.Structure):
    _fields_ = [('data1', C.c_uint32), ('data2', C.c_uint16), ('data3', C.c_uint16),
                ('data4', C.c_ubyte * 8)]

    @classmethod
    def from_string(cls, value):
        return cls.from_buffer_copy(uuid.UUID(value).bytes_le)


class _StartupInput(C.Structure):
    _fields_ = [('version', C.c_uint32), ('callback', C.c_void_p),
                ('suppress_background_thread', C.c_int), ('suppress_external_codecs', C.c_int)]


class _PropertyItem(C.Structure):
    _fields_ = [('id', C.c_uint32), ('length', C.c_uint32), ('type', C.c_uint16),
                ('value', C.c_void_p)]


class _EncoderParameter(C.Structure):
    _fields_ = [('guid', _Guid), ('number_of_values', C.c_uint32),
                ('type', C.c_uint32), ('value', C.c_void_p)]


class _EncoderParameters(C.Structure):
    _fields_ = [('count', C.c_uint32), ('parameter', _EncoderParameter)]


class _GdiPlus:
    def __init__(self):
        self.dll = C.WinDLL('gdiplus')
        pointer = C.c_void_p
        out_pointer = C.POINTER(pointer)
        uint_pointer = C.POINTER(C.c_uint32)
        signatures = {
            'GdiplusStartup': [C.POINTER(C.c_size_t), C.POINTER(_StartupInput), pointer],
            'GdipLoadImageFromFile': [C.c_wchar_p, out_pointer],
            'GdipGetImageWidth': [pointer, uint_pointer],
            'GdipGetImageHeight': [pointer, uint_pointer],
            'GdipGetPropertyItemSize': [pointer, C.c_uint32, uint_pointer],
            'GdipGetPropertyItem': [pointer, C.c_uint32, C.c_uint32, pointer],
            'GdipImageRotateFlip': [pointer, C.c_int],
            'GdipCreateBitmapFromScan0': [C.c_int, C.c_int, C.c_int, C.c_int, pointer, out_pointer],
            'GdipGetImageGraphicsContext': [pointer, out_pointer],
            'GdipSetInterpolationMode': [pointer, C.c_int],
            'GdipGraphicsClear': [pointer, C.c_uint32],
            'GdipDrawImageRectI': [pointer, pointer, C.c_int, C.c_int, C.c_int, C.c_int],
            'GdipSaveImageToFile': [pointer, C.c_wchar_p, C.POINTER(_Guid), pointer],
            'GdipDeleteGraphics': [pointer],
            'GdipDisposeImage': [pointer],
        }
        for name, argtypes in signatures.items():
            fn = getattr(self.dll, name)
            fn.argtypes = argtypes
            fn.restype = C.c_int
        self.dll.GdiplusShutdown.argtypes = [C.c_size_t]
        self.dll.GdiplusShutdown.restype = None
        self.token = C.c_size_t()
        self.check(self.dll.GdiplusStartup(C.byref(self.token), C.byref(_StartupInput(1)), None))
        atexit.register(self.dll.GdiplusShutdown, self.token)

    @staticmethod
    def check(status):
        if status:
            raise OSError(f'GDI+ image operation failed ({status})')

    def orient(self, image):
        size = C.c_uint32()
        if self.dll.GdipGetPropertyItemSize(image, 0x0112, C.byref(size)) != 0 or size.value < C.sizeof(_PropertyItem):
            return
        buffer = C.create_string_buffer(size.value)
        if self.dll.GdipGetPropertyItem(image, 0x0112, size.value, buffer) != 0:
            return
        item = C.cast(buffer, C.POINTER(_PropertyItem)).contents
        if item.type != 3 or item.length < 2 or not item.value:
            return
        orientation = C.cast(item.value, C.POINTER(C.c_uint16)).contents.value
        rotation = {2: 4, 3: 2, 4: 6, 5: 5, 6: 1, 7: 7, 8: 3}.get(orientation)
        if rotation is not None:
            self.check(self.dll.GdipImageRotateFlip(image, rotation))

    def encode(self, path, size):
        source, bitmap, graphics = C.c_void_p(), C.c_void_p(), C.c_void_p()
        try:
            self.check(self.dll.GdipLoadImageFromFile(str(path), C.byref(source)))
            self.orient(source)
            width, height = C.c_uint32(), C.c_uint32()
            self.check(self.dll.GdipGetImageWidth(source, C.byref(width)))
            self.check(self.dll.GdipGetImageHeight(source, C.byref(height)))
            scale = min(1, size / max(width.value, height.value))
            w, h = max(1, round(width.value * scale)), max(1, round(height.value * scale))
            # Format32bppARGB preserves transparent backgrounds.
            self.check(self.dll.GdipCreateBitmapFromScan0(w, h, 0, 0x26200A, None, C.byref(bitmap)))
            self.check(self.dll.GdipGetImageGraphicsContext(bitmap, C.byref(graphics)))
            self.check(self.dll.GdipGraphicsClear(graphics, 0))
            self.check(self.dll.GdipSetInterpolationMode(graphics, 7))  # HighQualityBicubic
            self.check(self.dll.GdipDrawImageRectI(graphics, source, 0, 0, w, h))
            jpeg = Path(path).suffix.lower() in ('.jpg', '.jpeg', '.jfif')
            encoder = _Guid.from_string('557cf401-1a04-11d3-9a73-0000f81ef32e' if jpeg else
                                        '557cf406-1a04-11d3-9a73-0000f81ef32e')
            quality = C.c_uint32(85)
            params = _EncoderParameters(1, _EncoderParameter(
                _Guid.from_string('1d5be4b5-fa4a-452d-9cdd-5db35105e7eb'),
                1, 4, C.cast(C.byref(quality), C.c_void_p)))
            with tempfile.TemporaryDirectory(prefix='bkn-med-thumb-') as directory:
                target = Path(directory) / ('image.jpg' if jpeg else 'image.png')
                self.check(self.dll.GdipSaveImageToFile(bitmap, str(target), C.byref(encoder),
                                                       C.byref(params) if jpeg else None))
                return target.read_bytes(), 'image/jpeg' if jpeg else 'image/png'
        finally:
            if graphics:
                self.dll.GdipDeleteGraphics(graphics)
            for image in (bitmap, source):
                if image:
                    self.dll.GdipDisposeImage(image)


try:
    _encoder = _GdiPlus() if os.name == 'nt' else None
except (OSError, AttributeError):
    _encoder = None


def thumbnail(path, size):
    if _encoder is None:
        return None
    try:
        return _encoder.encode(path, size)
    except (OSError, ValueError, ZeroDivisionError):
        return None
