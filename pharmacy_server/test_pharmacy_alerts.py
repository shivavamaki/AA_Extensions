"""Synthetic tests for the LINE-only Alert Center."""
import json
import os
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

import bkn_ks_server as server
import pharmacy_alerts as alerts
import pharmacy_alert_https as secure

USERS = {'admin': {'role': 'admin'}, 'operator': {'role': 'editor'}, 'staff': {'role': 'user'}}
CONFIG = ('synthetic-token', 'C' + 'a' * 32)


class AlertTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(prefix='bkn-line-test-')
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.store = alerts.AlertStore(self.root, lambda: USERS, server._atomic_write_json)
        config = patch.object(alerts.line, 'configuration', return_value=CONFIG)
        config.start()
        self.addCleanup(config.stop)

    def test_manual_text_durable_queue_and_ack(self):
        first = self.store.publish('Manual message\nSecond line', 'urgent', 'operator', 'one')
        self.assertTrue(self.store.publish('Manual message\nSecond line', 'urgent', 'operator', 'one')['duplicate'])
        with self.assertRaises(alerts.AlertError):
            self.store.publish('Different message', 'urgent', 'operator', 'one')
        with patch.object(alerts.line, 'send', side_effect=['retry', 'accepted']) as send:
            self.assertTrue(self.store.process_line_one())
            with patch.object(alerts.time, 'time', return_value=alerts.time.time() + 31):
                self.assertTrue(self.store.process_line_one())
            self.assertEqual(send.call_args_list[0].args[4], send.call_args_list[1].args[4])
            self.assertEqual(send.call_args.kwargs['text'], 'Manual message\nSecond line')
            self.assertFalse(self.store.process_line_one())
        ack = {'id': first['id'], 'acknowledgedAt': int(alerts.time.time() * 1000) + 1}
        self.store.import_line_acks('C' + 'b' * 32, [ack])
        self.assertIsNone(self.store.history()[0]['lineDelivery']['acknowledgedAt'])
        self.store.import_line_acks(CONFIG[1], [ack])
        self.assertIsNotNone(self.store.history()[0]['lineDelivery']['acknowledgedAt'])

    def test_retire_old_receivers_and_automatic_iv_jobs(self):
        now = alerts.time.time()
        job = {'id': 'old-job', 'target': alerts.line.destination(CONFIG), 'state': 'queued', 'attempts': 0, 'nextAt': now}
        self.store._write({'subscriptions': {'old-device': {}}, 'ivRecipients': ['staff'], 'lineIVEnabled': True,
                           'alerts': {'old': {'id': 'old', 'created': now, 'source': 'iv-monitor',
                                              'recipients': {'staff': {'jobs': [{'channel': 'web', 'state': 'queued'}]}},
                                              'lineDelivery': job}}})
        self.store.retire_legacy()
        state = self.store._read()
        self.assertNotIn('subscriptions', state)
        self.assertNotIn('lineIVEnabled', state)
        self.assertEqual(state['alerts']['old']['recipients']['staff']['jobs'][0]['state'], 'cancelled')
        self.assertEqual(state['alerts']['old']['lineDelivery']['state'], 'cancelled')
        with patch.object(alerts.line, 'send') as send:
            self.assertFalse(self.store.process_line_one())
            send.assert_not_called()

    def test_text_priority_and_editor_permissions(self):
        for text in ('', ' ' * 10, 'x' * 1001, 'text\x00'):
            with self.assertRaises(alerts.AlertError):
                self.store.publish(text, 'routine', 'operator', 'invalid')
        with self.assertRaises(alerts.AlertError):
            self.store.publish('text', 'routine', 'staff', 'invalid')
        with self.assertRaises(alerts.AlertError):
            self.store.publish('text', 'unknown', 'operator', 'invalid')

    def test_quota_exhaustion_and_one_push_request_for_text_and_button(self):
        self.store.publish('Free text alert', 'important', 'operator', 'quota')
        with patch.object(alerts.line, 'refresh', return_value={'connected': True, 'remainingAlerts': 0}), patch.object(alerts.line, 'request') as request:
            self.assertTrue(self.store.process_line_one())
            request.assert_not_called()
        self.assertEqual(self.store.history()[0]['lineDelivery']['state'], 'quota-exhausted')
        with patch.object(alerts.line, 'refresh', return_value={'connected': True, 'remainingAlerts': 1}), patch.object(alerts.line, 'request', return_value=(200, {})) as request:
            self.assertEqual(alerts.line.send(CONFIG, 'a'*32, 'manual', 'urgent', 'retry-key', 1, text='Manual message'), 'accepted')
            request.assert_called_once()
            payload = request.call_args.args[2]
            self.assertEqual(payload['to'], CONFIG[1])
            self.assertEqual(len(payload['messages']), 2)
            self.assertIn('Manual message', payload['messages'][0]['text'])
            self.assertEqual(payload['messages'][1]['template']['actions'][0]['data'], 'ack='+'a'*32)

    def test_http_roles_and_retired_routes(self):
        sessions = {name: {'username': name, 'role': data['role']} for name, data in USERS.items()}
        with patch.object(server, 'DATA_DIR', self.root), patch.object(server, '_load_users', return_value=USERS), patch.object(server, '_sessions', sessions), patch.object(server.Handler, 'log_message'):
            http = ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
            thread = threading.Thread(target=http.serve_forever, daemon=True); thread.start()
            def request(path='', user=None, body=None):
                headers = {'Authorization': 'Bearer ' + user} if user else {}
                if body is not None: headers['Content-Type'] = 'application/json'
                req = urllib.request.Request(f'http://127.0.0.1:{http.server_port}/api/pharmacy-alerts{path}', headers=headers, data=json.dumps(body).encode() if body is not None else None)
                try:
                    with urllib.request.urlopen(req, timeout=3) as res: return res.status, json.load(res)
                except urllib.error.HTTPError as exc: return exc.code, json.load(exc)
            try:
                payload = {'text': 'Test', 'severity': 'routine', 'eventKey': 'test'}
                self.assertEqual(request()[0], 401)
                self.assertEqual(request('', 'staff')[0], 403)
                self.assertEqual(request('/send', 'staff', payload)[0], 403)
                self.assertEqual(request('/send', 'operator', payload)[0], 200)
                self.assertEqual(request('/line-test', 'operator', {'eventKey': 't'})[0], 403)
                for path in ('/routing', '/line-routing', '/subscribe', '/remote-enroll', '/test', '/received', '/acknowledge'):
                    self.assertEqual(request(path, 'admin', {})[0], 410)
                result = request('', 'operator')[1]
                self.assertEqual(result['sent'][0]['message'], 'Test')
                self.assertNotIn('alerts', result)
                self.assertNotIn('devices', result)
                self.assertEqual(secure.POST_PATHS, {'/api/auth/login', '/api/auth/logout', '/api/pharmacy-alerts/send', '/api/pharmacy-alerts/line-test'})
            finally:
                http.shutdown(); http.server_close(); thread.join()

    def test_line_stateless_token_is_reused_until_renewal(self):
        with patch.dict(os.environ, {'BKN_LINE_CHANNEL_ID': '12345', 'BKN_LINE_CHANNEL_SECRET': 'synthetic'}), patch.object(alerts.line, '_token_cache', ('', 0)), patch.object(alerts.line, 'opener') as opener:
            response = opener.return_value.open.return_value.__enter__.return_value
            response.read.side_effect = [b'{"access_token":"first-token","expires_in":900}', b'{"access_token":"second-token","expires_in":900}']
            config = ('', CONFIG[1])
            with patch.object(alerts.line.time, 'monotonic', return_value=100):
                self.assertEqual(alerts.line.access_token(config), 'first-token')
                self.assertEqual(alerts.line.access_token(config), 'first-token')
            with patch.object(alerts.line.time, 'monotonic', return_value=941):
                self.assertEqual(alerts.line.access_token(config), 'second-token')
            self.assertEqual(opener.return_value.open.call_count, 2)


if __name__ == '__main__':
    unittest.main()
