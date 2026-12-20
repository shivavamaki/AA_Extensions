"""Synthetic image conversion and HTTP cache checks; no pharmacy data writes."""
import io
import os
import struct
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
import zlib
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

import bkn_ks_server as app
import med_image_thumbnails as thumbnails


def synthetic_png(width, height, rgba):
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))
    header = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    pixels = (b'\x00' + rgba * width) * height
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) + chunk(b'IDAT', zlib.compress(pixels)) + chunk(b'IEND', b'')


class ImageHandler(app.Handler):
    def log_message(self, *args):
        pass


class ThumbnailTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.path = Path(temporary.name) / 'SYNTHETIC.png'
        self.original = synthetic_png(1024, 768, b'\x12\x45\x86\x80')
        self.path.write_bytes(self.original)
        image_directory = patch.object(app, 'MED_IMAGES_DIR', self.path.parent)
        image_directory.start()
        self.addCleanup(image_directory.stop)
        self.server = ThreadingHTTPServer(('127.0.0.1', 0), ImageHandler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.thread.join)
        self.addCleanup(self.server.shutdown)
        self.url = f'http://127.0.0.1:{self.server.server_port}/med-image/SYNTHETIC'

    def get(self, url, etag=None):
        headers = {'If-None-Match': etag} if etag else {}
        request = urllib.request.Request(url, headers=headers)
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                return response.status, response.headers, response.read()
        except urllib.error.HTTPError as error:
            with error:
                return error.code, error.headers, error.read()

    def test_thumbnail_resolution_cache_and_original(self):
        if os.name != 'nt' and thumbnails.Image is None:
            self.skipTest('No image conversion backend available')
        status, headers, data = self.get(self.url + '?size=512')
        self.assertEqual(status, 200)
        if headers['Content-Type'] == 'image/webp':
            with thumbnails.Image.open(io.BytesIO(data)) as image:
                dimensions = image.size
                self.assertIn('A', image.getbands())
        else:
            self.assertEqual(headers['Content-Type'], 'image/png')
            dimensions = struct.unpack('>II', data[16:24])
            self.assertEqual(data[25], 6)  # PNG RGBA colour type
        self.assertEqual(dimensions, (512, 384))
        self.assertNotEqual(data, self.original)
        self.assertEqual(headers['Cache-Control'], 'private, no-cache')
        etag = headers['ETag']
        self.assertEqual(self.get(self.url + '?size=512', etag)[0], 304)
        original = self.get(self.url)
        self.assertEqual(original[2], self.original)
        self.assertNotEqual(original[1]['ETag'], etag)
        self.assertEqual(self.path.read_bytes(), self.original)
        updated = synthetic_png(900, 900, b'\x99\x44\x22\xff')
        self.path.write_bytes(updated)
        status, headers, data = self.get(self.url + '?size=512', etag)
        self.assertEqual(status, 200)
        self.assertNotEqual(headers['ETag'], etag)
        self.assertEqual(self.get(self.url)[2], updated)

    def test_conversion_failure_serves_cacheable_original(self):
        with patch.object(thumbnails, 'thumbnail', return_value=None):
            status, headers, data = self.get(self.url + '?size=512')
            self.assertEqual((status, data), (200, self.original))
            self.assertEqual(headers['Content-Type'], 'image/png')
            self.assertEqual(self.get(self.url + '?size=512', headers['ETag'])[0], 304)
        self.assertEqual(self.get(self.url.replace('SYNTHETIC', 'MISSING') + '?size=512')[0], 404)


if __name__ == '__main__':
    unittest.main()
