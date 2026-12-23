"""Optional internal HTTPS listener limited to the pharmacy alert application."""

import os
import socket
import ssl
import threading
import urllib.parse
from http.server import ThreadingHTTPServer
from pathlib import Path


BASE = '/api/pharmacy-alerts'
STATIC = '/static/pharmacy-alerts/'
ASSETS = {'index.html': 'text/html; charset=utf-8', 'app.js': 'text/javascript; charset=utf-8',
          'styles.css': 'text/css; charset=utf-8', 'sw.js': 'text/javascript; charset=utf-8',
          'icon-192.png': 'image/png'}
GET_PATHS = {'/pharmacy-alerts', BASE}
POST_PATHS = {'/api/auth/login', '/api/auth/logout', BASE + '/send', BASE + '/line-test'}


def restricted_handler(base_handler):
    """Reuse the existing account sessions and alert storage in the same process."""

    class AlertHandler(base_handler):
        def _cors(self):
            # The application and API share this HTTPS origin.
            pass

        def send_json(self, code, obj, *, local_only=True):
            super().send_json(code, obj, local_only=True)

        def end_headers(self):
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Referrer-Policy', 'no-referrer')
            self.send_header('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
            super().end_headers()

        def do_GET(self):
            path = urllib.parse.urlsplit(self.path).path
            if path == '/':
                self.send_response(302)
                self.send_header('Location', '/pharmacy-alerts')
                self.send_header('Content-Length', '0')
                self.end_headers()
            elif path in GET_PATHS:
                super().do_GET()
            elif path.startswith(STATIC) and path[len(STATIC):] in ASSETS:
                name = path[len(STATIC):]
                self._serve_file(Path(__file__).parent / 'www' / 'static' / 'pharmacy-alerts' / name, ASSETS[name])
            else:
                self.send_json(404, {'error': 'Page not found'})

        def do_POST(self):
            path = urllib.parse.urlsplit(self.path).path
            if path not in POST_PATHS:
                self.send_json(404, {'error': 'Page not found'})
                return
            if self.headers.get_content_type() != 'application/json':
                self.send_json(415, {'error': 'Send JSON'})
                return
            try:
                length = int(self.headers.get('Content-Length', '0'))
                if not 0 < length <= 8192 or self.headers.get('Transfer-Encoding'):
                    raise ValueError()
            except ValueError:
                self.send_json(413, {'error': 'Request must be 1–8192 bytes'})
                return
            super().do_POST()

        def _read_json_body(self):
            body = super()._read_json_body()
            if not isinstance(body, dict):
                raise ValueError('JSON object required')
            return body

        def do_PUT(self):
            self.send_json(405, {'error': 'Method not supported'})

        do_DELETE = do_PUT
        do_OPTIONS = do_PUT

    return AlertHandler


class _AlertHTTPSServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = os.name != 'nt'

    def server_bind(self):
        if os.name == 'nt':
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

    def process_request_thread(self, request, client_address):
        # A slow TLS handshake or incomplete request must not block the accept loop.
        request.settimeout(15)
        try:
            secure = self.tls_context.wrap_socket(request, server_side=True)
        except OSError:
            request.close()
            return
        super().process_request_thread(secure, client_address)


def create_server(handler, certificate, private_key, host='0.0.0.0', port=8766):
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.minimum_version = ssl.TLSVersion.TLSv1_2
    context.load_cert_chain(certificate, private_key)
    server = _AlertHTTPSServer((host, port), restricted_handler(handler))
    server.tls_context = context
    return server


def start(handler):
    certificate = os.environ.get('BKN_ALERT_TLS_CERT', '').strip()
    private_key = os.environ.get('BKN_ALERT_TLS_KEY', '').strip()
    if not certificate and not private_key:
        return None
    if not certificate or not private_key:
        raise ValueError('Set both BKN_ALERT_TLS_CERT and BKN_ALERT_TLS_KEY')
    port = int(os.environ.get('BKN_ALERT_TLS_PORT', '8766'))
    if not 1 <= port <= 65535:
        raise ValueError('Invalid alert HTTPS port')
    host = os.environ.get('BKN_ALERT_TLS_BIND', '0.0.0.0')
    server = create_server(handler, certificate, private_key, host, port)
    threading.Thread(target=server.serve_forever, name='pharmacy-alert-https', daemon=True).start()
    return server
