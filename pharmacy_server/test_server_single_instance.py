"""One listener per port, including Windows legacy SO_REUSEADDR servers."""
import unittest
from http.server import ThreadingHTTPServer
import bkn_ks_server as app

class SingleInstanceTests(unittest.TestCase):
    def test_updated_server_refuses_port_held_by_legacy_server(self):
        first=ThreadingHTTPServer(('127.0.0.1',0),app.Handler)
        self.addCleanup(first.server_close)
        with self.assertRaises(OSError):
            app._QuietHTTPServer(first.server_address,app.Handler)

    def test_updated_server_refuses_second_listener(self):
        first=app._QuietHTTPServer(('127.0.0.1',0),app.Handler)
        self.addCleanup(first.server_close)
        with self.assertRaises(OSError):
            ThreadingHTTPServer(first.server_address,app.Handler)

if __name__=='__main__':unittest.main()
