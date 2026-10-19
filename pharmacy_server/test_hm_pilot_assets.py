"""Hosted asset checks without patient data or production server writes."""
import gzip
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
import bkn_ks_server as app

class HostedAssetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(('127.0.0.1', 0), app.Handler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f'http://127.0.0.1:{cls.server.server_port}/hm-pilot/'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def test_html_compressed_with_ordered_deferred_scripts(self):
        request = urllib.request.Request(self.base + 'src/features/home-med/page-home-med.html', headers={'Accept-Encoding': 'gzip'})
        with urllib.request.urlopen(request) as response:
            compressed = response.read()
            self.assertEqual(response.headers['Content-Encoding'], 'gzip')
            self.assertEqual(response.headers['Cache-Control'], 'no-store')
        html = gzip.decompress(compressed).decode()
        self.assertIn('<script defer src="/static/hm-hosted.js?v=20261014-loading"', html)
        self.assertNotIn('<script src=', html)
        self.assertLess(html.index('core/dom.js'), html.index('/static/hm-hosted.js'))
        self.assertLess(html.index('medical-glossary.js'), html.index('src="page-home-med.js"'))
        self.assertLess(len(compressed), len(html.encode()) / 2)

    def test_script_revalidation_and_compression(self):
        url = self.base + 'src/features/home-med/page-home-med.js'
        with urllib.request.urlopen(urllib.request.Request(url, headers={'Accept-Encoding': 'gzip'})) as response:
            etag = response.headers['ETag']
            self.assertEqual(response.headers['Content-Encoding'], 'gzip')
            self.assertIn(b'fetchAndRender', gzip.decompress(response.read()))
        with self.assertRaises(urllib.error.HTTPError) as error:
            urllib.request.urlopen(urllib.request.Request(url, headers={'If-None-Match': etag}))
        self.assertEqual(error.exception.code, 304)

    def test_allowlist_still_blocks_other_files(self):
        with self.assertRaises(urllib.error.HTTPError) as error:
            urllib.request.urlopen(self.base + 'manifest.json')
        self.assertEqual(error.exception.code, 404)

if __name__ == '__main__':
    unittest.main()
