"""Outbound LINE Messaging API transport for one approved staff group."""

import hashlib
import ctypes
import json
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


GROUP_ID = re.compile(r'C[0-9a-f]{32}\Z')
FREE_LIMIT = 300
_lock = threading.Lock()
_status = {}
_last_check = 0
_token_lock = threading.Lock()
_token_cache = ('', 0)


def configuration():
    token = os.environ.get('BKN_LINE_CHANNEL_TOKEN', '').strip()
    group = os.environ.get('BKN_LINE_GROUP_ID', '').strip()
    oauth = os.environ.get('BKN_LINE_CHANNEL_SECRET', '').strip() and os.environ.get('BKN_LINE_CHANNEL_ID', '').isdigit()
    return (token, group) if (token or oauth) and GROUP_ID.fullmatch(group) else None


def read_dpapi(path):
    """Decode the Windows PowerShell ConvertFrom-SecureString DPAPI representation."""
    from ctypes import wintypes

    class Blob(ctypes.Structure):
        _fields_ = [('size', wintypes.DWORD), ('data', ctypes.POINTER(ctypes.c_ubyte))]

    encrypted = bytes.fromhex(path.read_text(encoding='ascii').strip())
    buffer = (ctypes.c_ubyte * len(encrypted)).from_buffer_copy(encrypted)
    source = Blob(len(encrypted), buffer)
    result = Blob()
    crypt = ctypes.WinDLL('crypt32', use_last_error=True)
    crypt.CryptUnprotectData.argtypes = [ctypes.POINTER(Blob), ctypes.c_void_p, ctypes.c_void_p,
                                        ctypes.c_void_p, ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(Blob)]
    crypt.CryptUnprotectData.restype = wintypes.BOOL
    if not crypt.CryptUnprotectData(ctypes.byref(source), None, None, None, None, 1, ctypes.byref(result)):
        raise OSError('Unable to decrypt the saved LINE credentials')
    try:
        return ctypes.string_at(result.data, result.size).decode('utf-16-le')
    finally:
        ctypes.memset(result.data, 0, result.size)
        free = ctypes.WinDLL('kernel32').LocalFree
        free.argtypes = [ctypes.c_void_p]
        free.restype = ctypes.c_void_p
        free(result.data)


def load_saved_configuration():
    """Load the current Windows user's DPAPI-protected token at server startup."""
    if os.name != 'nt' or not os.environ.get('LOCALAPPDATA'):
        return
    folder = Path(os.environ['LOCALAPPDATA']) / 'BKNPharmacy' / 'alerts'
    def restore(secret_file, value_file, secret_env, value_env, pattern):
        if os.environ.get(secret_env) or os.environ.get(value_env):
            return
        if not (folder / secret_file).is_file() or not (folder / value_file).is_file():
            return
        try:
            value = (folder / value_file).read_text(encoding='utf-8-sig').strip()
            secret = read_dpapi(folder / secret_file)
            if secret and pattern.fullmatch(value):
                os.environ[value_env] = value
                os.environ[secret_env] = secret
        except (OSError, ValueError):
            return
    restore('line-token.dpapi', 'line-group.txt', 'BKN_LINE_CHANNEL_TOKEN', 'BKN_LINE_GROUP_ID', GROUP_ID)
    if not configuration():
        restore('line-channel-secret.dpapi', 'line-channel-id.txt', 'BKN_LINE_CHANNEL_SECRET', 'BKN_LINE_CHANNEL_ID', re.compile(r'\d+\Z'))
        if not os.environ.get('BKN_LINE_GROUP_ID') and (folder / 'line-group.txt').is_file():
            group = (folder / 'line-group.txt').read_text(encoding='utf-8-sig').strip()
            if GROUP_ID.fullmatch(group):
                os.environ['BKN_LINE_GROUP_ID'] = group
    if configuration():
        restore('relay-secret.dpapi', 'relay-url.txt', 'BKN_ALERT_RELAY_SECRET', 'BKN_ALERT_RELAY_URL', re.compile(r'https://[^/\s]+\Z'))


def destination(config):
    return hashlib.sha256(config[1].encode()).hexdigest()


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def opener():
    # Only LINE's fixed HTTPS API uses direct access; the hospital proxy requires authentication.
    return urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())


def access_token(config):
    global _token_cache
    if config[0]:
        return config[0]
    with _token_lock:
        if time.monotonic() < _token_cache[1]:
            return _token_cache[0]
        data = urllib.parse.urlencode({'grant_type': 'client_credentials', 'client_id': os.environ['BKN_LINE_CHANNEL_ID'],
                                       'client_secret': os.environ['BKN_LINE_CHANNEL_SECRET']}).encode('ascii')
        req = urllib.request.Request('https://api.line.me/oauth2/v3/token', data=data,
                                     headers={'Content-Type': 'application/x-www-form-urlencoded'})
        with opener().open(req, timeout=8) as response:
            value = json.loads(response.read(65536))
        token, expires = value['access_token'], value['expires_in']
        if not isinstance(token, str) or not token or type(expires) is not int or expires <= 60:
            raise ValueError('LINE returned invalid token data')
        _token_cache = (token, time.monotonic() + expires - 60)
        return token


def request(config, path, payload=None, retry_key=None):
    try:
        headers = {'Authorization': 'Bearer ' + access_token(config), 'Content-Type': 'application/json'}
        if retry_key:
            headers['X-Line-Retry-Key'] = retry_key
        data = None if payload is None else json.dumps(payload, ensure_ascii=False).encode('utf-8')
        req = urllib.request.Request('https://api.line.me/v2/bot/' + path, data=data, headers=headers)
        with opener().open(req, timeout=8) as response:
            return response.status, json.loads(response.read(65536))
    except urllib.error.HTTPError as error:
        return error.code, {'accepted': bool(error.headers.get('x-line-accepted-request-id'))}
    except (OSError, ValueError, KeyError, TypeError):
        return 503, {}


def status():
    config = configuration()
    with _lock:
        return {'configured': bool(config), **(_status if config else {})}


def refresh(config, force=False):
    global _last_check, _status
    with _lock:
        if not force and time.monotonic() - _last_check < 60 and _status:
            return dict(_status)
    results = [request(config, path) for path in ('message/quota', 'message/quota/consumption',
                                                   f'group/{config[1]}/members/count')]
    with _lock:
        _last_check = time.monotonic()
        if any(code != 200 for code, _ in results):
            _status = {'connected': False, 'error': 'LINE quota or group check failed'}
        else:
            quota, consumption, group = (value for _, value in results)
            limit = quota.get('value', FREE_LIMIT)
            used, members = consumption.get('totalUsage'), group.get('count')
            if not all(type(value) is int and value >= 0 for value in (limit, used, members)) or not members:
                _status = {'connected': False, 'error': 'LINE returned invalid quota or group size'}
            else:
                limit = min(FREE_LIMIT, limit)
                _status = {'connected': True, 'limit': limit, 'used': used, 'members': members,
                           'remainingMessages': max(0, limit - used),
                           'remainingAlerts': max(0, limit - used) // members}
        return dict(_status)


TITLES = {'test': 'ทดสอบการแจ้งเตือน', 'iv_order_change': 'มีการเปลี่ยนแปลงคำสั่งยา IV',
          'workflow': 'มีงานเภสัชกรรมต้องตรวจสอบ', 'inventory': 'โปรดตรวจสอบงานคลังยา',
          'server': 'โปรดตรวจสอบระบบเภสัชกรรม'}


def send(config, alert_id, category, severity, retry_key, attempts, *, text=None):
    checks = refresh(config, force=True)
    if not checks.get('connected'):
        return 'retry'
    if not checks['remainingAlerts']:
        return 'quota-exhausted' if attempts == 1 else 'unconfirmed'
    title = ('🚨 ' if severity == 'urgent' else '🔔 ') + TITLES.get(category, 'แจ้งเตือนงานเภสัชกรรม')
    message = {'type': 'template', 'altText': 'BKN Pharmacy: ' + title,
               'template': {'type': 'buttons', 'title': 'BKN Pharmacy Alert',
                            'text': title + '\nกรุณาตรวจสอบระบบในโรงพยาบาล',
                            'actions': [{'type': 'postback', 'label': 'รับทราบ',
                                         'data': 'ack=' + alert_id,
                                         'displayText': 'รับทราบการแจ้งเตือน ' + alert_id[:8]}]}}
    messages = [message]
    if text is not None:
        # A single push request counts once per recipient, even with two message objects.
        messages.insert(0, {'type': 'text', 'text': title + '\n' + text})
        message['template']['text'] = 'กรุณากดรับทราบเมื่อได้รับข้อความ'
    code, detail = request(config, 'message/push', {'to': config[1], 'messages': messages}, retry_key)
    if code == 200 or (code == 409 and detail.get('accepted')):
        refresh(config, force=True)
        return 'accepted'
    if code == 429:
        return 'quota-exhausted' if not refresh(config, force=True).get('remainingAlerts') else 'retry'
    return 'retry' if code >= 500 else 'failed'
