"""Outbound bridge for LINE group acknowledgements; no phone users or alerts are exported."""

import json
import logging
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

from pharmacy_alerts import AlertError

LOGGER = logging.getLogger(__name__)
KEY = re.compile(r'[a-f0-9]{64}\Z')


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class RelayClient:
    def __init__(self, url, secret, *, allow_local=False):
        parsed = urllib.parse.urlsplit(url)
        local = allow_local and parsed.scheme == 'http' and parsed.hostname in ('localhost', '127.0.0.1')
        if ((parsed.scheme != 'https' and not local) or not parsed.hostname or parsed.username or parsed.password
                or parsed.path not in ('', '/') or parsed.query or parsed.fragment or not KEY.fullmatch(secret)):
            raise ValueError('Use the trusted alert gateway HTTPS origin and a 64-hex bridge secret')
        self.url = url.rstrip('/')
        self.secret = secret
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), _NoRedirect())

    def request(self, path, payload=None):
        data = None if payload is None else json.dumps(payload, separators=(',', ':')).encode('utf-8')
        headers = {'Authorization': 'Bearer ' + self.secret, 'Content-Type': 'application/json',
                   'User-Agent': 'BKN-Pharmacy-Alert-Bridge/1.0'}
        request = urllib.request.Request(self.url + path, data=data, headers=headers)
        try:
            with self.opener.open(request, timeout=12) as response:
                raw = response.read(2_000_001)
                if len(raw) > 2_000_000:
                    raise ValueError('Gateway response too large')
                return json.loads(raw)
        except urllib.error.HTTPError:
            raise AlertError(503, 'Alert gateway rejected the bridge request') from None
        except (OSError, ValueError):
            raise AlertError(503, 'Alert gateway unavailable') from None



class RelaySync:
    def __init__(self, client, store):
        self.client = client
        self.store = store

    def sync_once(self):
        state = self.client.request('/bridge/line-state')
        self.store.import_line_acks(state.get('groupId'), state.get('acknowledgements', []))
        self.client.request('/bridge/heartbeat', {})


_service = None
_start_lock = threading.Lock()


def start(store):
    global _service
    url = os.environ.get('BKN_ALERT_RELAY_URL', '').strip()
    secret = os.environ.get('BKN_ALERT_RELAY_SECRET', '').strip()
    if not url or not secret:
        return
    with _start_lock:
        if _service:
            return
        try:
            _service = RelaySync(RelayClient(url, secret), store)
        except ValueError:
            LOGGER.warning('LINE acknowledgement gateway configuration invalid')
            return

        def run():
            while True:
                try:
                    _service.sync_once()
                except Exception:
                    LOGGER.warning('LINE acknowledgement synchronization unavailable')
                time.sleep(10)

        threading.Thread(target=run, name='pharmacy-line-acknowledgements', daemon=True).start()
