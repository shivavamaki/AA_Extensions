"""Bounded, in-memory API counters. Never stores query strings or request bodies."""
import re
import threading
from datetime import datetime, timezone
from urllib.parse import urlsplit


def endpoint_key(path):
    parts = urlsplit(str(path)).path.split('/')
    # Per-record routes are grouped rather than exposing patient/visit identifiers.
    collections = {'patients', 'hmr', 'hmq', 'iv-worklist', 'opd-queue', 'report-sessions', 'hm-atb-requests'}
    fixed = {'range', 'by-visit', 'capabilities', 'sync', 'scan-patient', 'scan-roster', 'new', 'list'}
    for index, part in enumerate(parts):
        if (re.fullmatch(r'[a-fA-F0-9]{16,}|\d{4}-\d{2}-\d{2}|(?:\d+-){1,3}\d+|\d+', part) or
                re.match(r'^(?:HMQ|OPDQ|IV)-', part) or
                (index and parts[index-1] in collections and part not in fixed)):
            parts[index] = ':id'
    return '/'.join(parts)[:160]


class FetchSummary:
    def __init__(self, max_endpoints=256):
        self.lock = threading.Lock()
        self.started_at = datetime.now(timezone.utc).isoformat()
        self.max_endpoints = max_endpoints
        self.groups = {'arcus': {}, 'pharmacy': {}}

    def record(self, group, method, path, ok, elapsed_ms=0, retries=0):
        if group not in self.groups:
            return
        key = (str(method).upper()[:12], endpoint_key(path))
        ms = max(0, float(elapsed_ms or 0))
        with self.lock:
            entries = self.groups[group]
            if key not in entries and len(entries) >= self.max_endpoints:
                key = ('OTHER', '/other-endpoints')
            row = entries.setdefault(key, {'calls': 0, 'ok': 0, 'failed': 0, 'totalMs': 0, 'retries': 0})
            row['calls'] += 1
            row['ok' if ok else 'failed'] += 1
            row['totalMs'] += ms
            row['retries'] += max(0, int(retries or 0))

    def snapshot(self):
        with self.lock:
            result = {'since': self.started_at, 'groups': {}}
            for name, entries in self.groups.items():
                rows = [dict(method=method, endpoint=path, calls=row['calls'], ok=row['ok'],
                             failed=row['failed'], retries=row['retries'],
                             avgMs=round(row['totalMs']/row['calls'], 1))
                        for (method, path), row in entries.items()]
                calls = sum(row['calls'] for row in entries.values())
                result['groups'][name] = {
                    'calls': calls, 'ok': sum(row['ok'] for row in entries.values()),
                    'failed': sum(row['failed'] for row in entries.values()),
                    'avgMs': round(sum(row['totalMs'] for row in entries.values())/calls, 1) if calls else 0,
                    'retries': sum(row['retries'] for row in entries.values()),
                    'endpoints': sorted(rows, key=lambda row: (-row['calls'], row['endpoint'], row['method'])),
                }
            return result
