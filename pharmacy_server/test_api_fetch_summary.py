"""Synthetic API monitoring tests; no network or production storage."""
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from types import SimpleNamespace
from unittest.mock import patch
import api_fetch_summary as summary
import bkn_ks_server as app


class FetchSummaryTests(unittest.TestCase):
    def test_groups_totals_weighted_latency_and_retries(self):
        counter = summary.FetchSummary()
        counter.record('arcus', 'POST', '/orders', True, 100, 1)
        counter.record('arcus', 'POST', '/orders', False, 300, 2)
        counter.record('pharmacy', 'GET', '/api/health', True, 10)
        groups = counter.snapshot()['groups']
        self.assertEqual((groups['arcus']['calls'], groups['arcus']['ok'], groups['arcus']['failed']), (2, 1, 1))
        self.assertEqual((groups['arcus']['avgMs'], groups['arcus']['retries']), (200, 3))
        self.assertEqual(groups['pharmacy']['calls'], 1)
        self.assertEqual(groups['pharmacy']['avgMs'], 10)

    def test_queries_and_patient_ids_are_not_kept(self):
        a = summary.endpoint_key('/api/patients/'+'a'*24+'/captures/'+'b'*24+'?token=private')
        b = summary.endpoint_key('/api/patients/'+'c'*24+'/captures/'+'d'*24)
        self.assertEqual(a, b)
        self.assertNotIn('private', a)
        self.assertNotIn('a'*24, a)
        self.assertEqual(summary.endpoint_key('/api/hmr/I48-26-000001'), '/api/hmr/:id')
        self.assertEqual(summary.endpoint_key('/api/iv-worklist/scan-patient'), '/api/iv-worklist/scan-patient')

    def test_concurrent_events_are_not_lost_and_snapshots_are_copies(self):
        counter = summary.FetchSummary()
        def record(_):
            for index in range(100):
                counter.record('pharmacy', 'GET', '/api/health', True, 10)
        with ThreadPoolExecutor(max_workers=8) as pool:
            list(pool.map(record, range(8)))
        state = counter.snapshot()
        self.assertEqual(state['groups']['pharmacy']['calls'], 800)
        state['groups']['pharmacy']['endpoints'][0]['calls'] = 0
        self.assertEqual(counter.snapshot()['groups']['pharmacy']['endpoints'][0]['calls'], 800)

    def test_endpoint_cardinality_is_bounded_without_losing_totals(self):
        counter = summary.FetchSummary(max_endpoints=2)
        for path in ('/api/one', '/api/two', '/api/three', '/api/four'):
            counter.record('pharmacy', 'GET', path, True)
        state = counter.snapshot()['groups']['pharmacy']
        self.assertEqual(state['calls'], 4)
        self.assertLessEqual(len(state['endpoints']), 3)
        self.assertEqual(next(row['calls'] for row in state['endpoints'] if row['endpoint'] == '/other-endpoints'), 2)

    def test_server_hooks_keep_upstream_and_incoming_separate(self):
        counter = summary.FetchSummary()
        with patch.object(app, '_FETCH_SUMMARY', counter), patch.object(app, '_record_request'), \
                patch.object(app, '_ARCUS_STATS', {}), patch.object(app, '_ARCUS_RECENT', []):
            app._record_arcus_call('https://arcusair.bdms.co.th/orders', True, 70, retries=1)
            handler = SimpleNamespace(command='GET', path='/api/patients/'+'a'*24+'?secret=x')
            app.Handler.log_message(handler, '', 'GET', '200', '20')
            handler.path = '/static/dashboard.js'
            app.Handler.log_message(handler, '', 'GET', '200', '20')
            handler.command, handler.path = 'OPTIONS', '/api/health'
            app.Handler.log_message(handler, '', 'OPTIONS', '204', '0')
        state = counter.snapshot()['groups']
        self.assertEqual(state['arcus']['calls'], 1)
        self.assertEqual(state['pharmacy']['calls'], 1)

    def test_summary_route_returns_only_in_memory_counters(self):
        replies = []
        handler = SimpleNamespace(path='/api/fetch-summary',
            _serve_iv_presets=lambda: False, _handle_medication_preparation=lambda: False,
            _handle_mobile_preparation_auto=lambda: False,
            _serve_hm_pilot=lambda: False, _handle_report_session=lambda: False,
            send_json=lambda status, value: replies.append((status, value)))
        with patch.object(app, '_FETCH_SUMMARY', summary.FetchSummary()):
            app.Handler.do_GET(handler)
        self.assertEqual(replies[0][0], 200)
        self.assertEqual(replies[0][1]['groups']['arcus']['calls'], 0)


if __name__ == '__main__':
    unittest.main()
