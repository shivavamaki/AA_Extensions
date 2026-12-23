"""Durable manual LINE group alert queue and acknowledgement history."""

import hashlib
import json
import logging
import re
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

import pharmacy_alert_line as line

SEND_ROLES = ('super_admin', 'admin', 'editor')
MANAGE_ROLES = ('super_admin', 'admin')
SEVERITIES = ('routine', 'important', 'urgent')
RETENTION_SECONDS = 30 * 86400
DELIVERY_SECONDS = 3600
RETRY_DELAYS = (30, 120, 300, 600)
LOCK = threading.RLock()
LOGGER = logging.getLogger(__name__)
EVENT_KEY = re.compile(r'[a-zA-Z0-9_-]{1,100}\Z')
MAX_TEXT = 1000


class AlertError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def _iso(timestamp):
    return datetime.fromtimestamp(timestamp, timezone.utc).isoformat()


class AlertStore:
    def __init__(self, folder, load_users, atomic_write):
        self.path = Path(folder) / 'alerts.json'
        self.load_users = load_users
        self.atomic_write = atomic_write

    def _read(self):
        try:
            state = json.loads(self.path.read_text(encoding='utf-8'))
        except FileNotFoundError:
            return {'alerts': {}}
        except (json.JSONDecodeError, UnicodeDecodeError):
            raise OSError('Invalid alert storage') from None
        if not isinstance(state, dict) or not isinstance(state.get('alerts'), dict):
            raise OSError('Invalid alert storage')
        return state

    def _write(self, state):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.atomic_write(self.path, state)

    def retire_legacy(self):
        """Revoke receiver registrations, queued web pushes and automatic IV delivery."""
        with LOCK:
            state = self._read()
            changed = False
            for key in ('subscriptions', 'ivRecipients', 'lineIVEnabled'):
                if key in state:
                    del state[key]
                    changed = True
            for record in state['alerts'].values():
                for recipient in record.get('recipients', {}).values():
                    for job in recipient.get('jobs', []):
                        if job.get('state') == 'queued':
                            job['state'] = 'cancelled'
                            changed = True
                job = record.get('lineDelivery')
                if record.get('source') == 'iv-monitor' and job and job['state'] == 'queued':
                    job['state'] = 'cancelled'
                    changed = True
            if changed:
                self._write(state)

    def line_status(self):
        return line.status()

    def publish(self, text, severity, sender, event_key, *, test=False):
        if severity not in SEVERITIES:
            raise AlertError(400, 'Choose a valid priority')
        if (not isinstance(text, str) or not 1 <= len(text.strip()) <= MAX_TEXT
                or any(ord(char) < 32 and char not in '\n\r\t' for char in text)):
            raise AlertError(400, f'Enter a message of 1–{MAX_TEXT} characters')
        text = text.strip()
        if not isinstance(event_key, str) or not EVENT_KEY.fullmatch(event_key):
            raise AlertError(400, 'A valid event key is required')
        config = line.configuration()
        if not config:
            raise AlertError(503, 'LINE group is awaiting server configuration')
        user = self.load_users().get(sender, {})
        if user.get('role') not in SEND_ROLES or user.get('must_change_pw'):
            raise AlertError(403, 'Only authorized operators can send LINE alerts')
        source = 'line-test' if test else 'line-manual'
        alert_id = hashlib.sha256((sender + '\n' + source + '\n' + event_key).encode()).hexdigest()[:32]
        now = time.time()
        with LOCK:
            state = self._read()
            existing = state['alerts'].get(alert_id)
            if existing:
                if (existing.get('message'), existing.get('severity')) != (text, severity):
                    raise AlertError(409, 'This event key was used for a different alert')
                return {'id': alert_id, 'duplicate': True}
            job = {'id': str(uuid.uuid4()), 'channel': 'line', 'target': line.destination(config),
                   'state': 'queued', 'attempts': 0, 'nextAt': now}
            state['alerts'][alert_id] = {'id': alert_id, 'category': 'test' if test else 'manual',
                                        'severity': severity, 'title': 'LINE test' if test else 'LINE alert',
                                        'message': text, 'sender': sender, 'source': source,
                                        'createdAt': _iso(now), 'created': now, 'lineDelivery': job}
            self._write(state)
        return {'id': alert_id, 'duplicate': False}

    def history(self):
        cutoff = time.time() - RETENTION_SECONDS
        with LOCK:
            records = sorted((r for r in self._read()['alerts'].values()
                              if r.get('lineDelivery') and r['created'] >= cutoff),
                             key=lambda r: r['created'], reverse=True)
            return [{'id': r['id'], 'message': r.get('message', ''), 'title': r.get('title', 'LINE alert'),
                     'severity': r['severity'], 'createdAt': r['createdAt'], 'sender': r['sender'],
                     'lineDelivery': {'state': r['lineDelivery']['state'],
                                      'acknowledgedAt': r['lineDelivery'].get('acknowledgedAt')}} for r in records]

    def process_line_one(self):
        now = time.time()
        config = line.configuration()
        chosen = None
        with LOCK:
            state = self._read()
            changed = False
            for identifier, record in list(state['alerts'].items()):
                if record['created'] < now - RETENTION_SECONDS:
                    del state['alerts'][identifier]
                    changed = True
                    continue
                job = record.get('lineDelivery')
                if not job or job['state'] != 'queued':
                    continue
                if not config or job['target'] != line.destination(config) or record.get('source') == 'iv-monitor':
                    job['state'] = 'cancelled'
                elif record['created'] < now - DELIVERY_SECONDS or job['attempts'] >= len(RETRY_DELAYS) + 1:
                    job['state'] = 'expired'
                elif chosen is None and job['nextAt'] <= now:
                    job['attempts'] += 1
                    job['nextAt'] = now + 90
                    chosen = (dict(record), dict(job))
                else:
                    continue
                changed = True
            if changed:
                self._write(state)
        if not chosen:
            return False
        record, job = chosen
        # Older manually queued predefined alerts retain the original template on retry.
        custom = record['message'] if record.get('source') in ('line-manual', 'line-test') and not record.get('recipients') else None
        outcome = line.send(config, record['id'], record['category'], record['severity'], job['id'], job['attempts'], text=custom)
        with LOCK:
            state = self._read()
            saved = state['alerts'].get(record['id'], {}).get('lineDelivery')
            if saved and saved['id'] == job['id'] and saved['state'] == 'queued':
                if outcome == 'retry' and saved['attempts'] <= len(RETRY_DELAYS):
                    saved['nextAt'] = time.time() + RETRY_DELAYS[saved['attempts'] - 1]
                else:
                    saved['state'] = 'failed' if outcome == 'retry' else outcome
                self._write(state)
        return True

    def import_line_acks(self, group, acknowledgements):
        config = line.configuration()
        if not config or config[1] != group:
            return
        with LOCK:
            state = self._read()
            changed = False
            for ack in acknowledgements:
                record = state['alerts'].get(ack.get('id'), {})
                job = record.get('lineDelivery')
                timestamp = ack.get('acknowledgedAt')
                if (job and job['target'] == line.destination(config) and not job.get('acknowledgedAt')
                        and type(timestamp) is int and record['created'] * 1000 <= timestamp <= (time.time() + 60) * 1000):
                    job['acknowledgedAt'] = _iso(timestamp / 1000)
                    job['state'] = 'accepted'
                    changed = True
            if changed:
                self._write(state)


_workers = set()


def start(store):
    with LOCK:
        if store.path in _workers:
            return
        _workers.add(store.path)
    line.load_saved_configuration()
    try:
        store.retire_legacy()
    except OSError:
        LOGGER.warning('Unable to retire legacy alert registrations; storage unavailable')

    def run():
        while True:
            try:
                config = line.configuration()
                if config:
                    line.refresh(config)
                if store.process_line_one():
                    continue
            except Exception:
                LOGGER.warning('LINE delivery unavailable; will retry')
            time.sleep(5)

    threading.Thread(target=run, name='pharmacy-line-delivery', daemon=True).start()
