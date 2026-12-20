import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch
import hm_report_cache as cache
import hm_report_loading as loading


class LoadingTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.ctx = {'patientuid': 'synthetic', 'patientvisituid': self.id()}

    def build(self):
        return {'dose': 1}, {'ok': True, 'meds': [{'dose': 1}]}

    def test_fresh_cache_never_calls_upstream(self):
        cache.save(self.directory.name, self.ctx, *self.build())
        def fail():
            self.fail('Upstream called for fresh cache')
        result = loading.report(self.directory.name, self.ctx, fail)
        self.assertEqual(result['cacheStatus'], 'fresh-cache')
        self.assertIn('cacheSavedAt', result)

    def test_stale_returns_before_refresh_and_survives_outage(self):
        cache.save(self.directory.name, self.ctx, *self.build(), now=time.time()-120)
        started, release, finished = threading.Event(), threading.Event(), threading.Event()
        def slow():
            started.set()
            release.wait(2)
            finished.set()
            raise OSError('offline')
        result = loading.report(self.directory.name, self.ctx, slow)
        self.assertEqual(result['cacheStatus'], 'stale-cache')
        self.assertTrue(started.wait(1))
        self.assertFalse(finished.is_set())
        release.set()
        self.assertTrue(finished.wait(1))
        self.assertIsNotNone(cache.load(self.directory.name, self.ctx))

    def test_coalesces_and_copies_results(self):
        started, release = threading.Event(), threading.Event()
        calls = []
        def slow():
            calls.append(1)
            started.set()
            release.wait(2)
            return self.build()
        with ThreadPoolExecutor(max_workers=4) as executor:
            futures = [executor.submit(loading.report, self.directory.name, self.ctx, slow) for _ in range(4)]
            self.assertTrue(started.wait(1))
            time.sleep(.05)
            release.set()
            results = [f.result() for f in futures]
        self.assertEqual(len(calls), 1)
        results[0]['meds'][0]['dose'] = 99
        self.assertEqual(results[1]['meds'][0]['dose'], 1)

    def test_force_live_and_scope_isolation(self):
        cache.save(self.directory.name, self.ctx, *self.build())
        result = loading.report(self.directory.name, self.ctx,
                                lambda: ({}, {'ok': True, 'meds': []}), force_live=True)
        self.assertEqual(result['meds'], [])
        self.assertIsNone(cache.load(self.directory.name, dict(self.ctx, organisationuid='other')))
        self.assertIsNone(cache.load(self.directory.name, dict(self.ctx, patientvisituid='other')))

    def test_new_hosted_session_uses_current_orders_and_supplements(self):
        import bkn_ks_server as app
        request = {'reportType': 'home-med-ipd'}
        for cache_age in (5, 120):
            with self.subTest(cache_age=cache_age):
                context = dict(self.ctx, patientvisituid=f'synthetic-{cache_age}')
                cache.save(self.directory.name, context, {'old': True},
                           {'ok': True, 'meds': [{'dose': 1}], 'appointmentText': 'Old'},
                           now=time.time()-cache_age)
                with (
                    patch.object(app, 'HM_PREBUILT_DIR', self.directory.name),
                    patch.object(app, 'fetch_arcus_discharge_meds', return_value={'orderitems': []}) as fetch,
                    patch.object(app, 'build_home_med_from_arcus', return_value={'meds': [{'dose': 2}]}),
                    patch.object(app, 'fetch_arcus_allergies', return_value={}),
                    patch.object(app, 'build_allergies_from_arcus', return_value={'items': [{'name': 'Synthetic'}]}),
                    patch.object(app, 'fetch_arcus_future_appointments', return_value={}),
                    patch.object(app, 'format_appointments_th', return_value='Current appointment'),
                    patch.object(app.hm_meal_slots, 'annotate'),
                    patch.object(app, '_log_home_med_fetch'),
                ):
                    result = app._build_session_report(request, context)
                fetch.assert_called_once()
                self.assertEqual(result['meds'], [{'dose': 2}])
                self.assertEqual(result['appointmentText'], 'Current appointment')
                self.assertEqual(result['allergies']['items'], [{'name': 'Synthetic'}])
                self.assertEqual(result['cacheStatus'], 'live')

    def test_wait_is_bounded_and_failure_releases_key(self):
        release, done = threading.Event(), threading.Event()
        def slow():
            release.wait(2)
            done.set()
            return self.build()
        with patch.object(loading, 'WAIT_SECONDS', .01):
            with self.assertRaises(TimeoutError):
                loading.report(self.directory.name, self.ctx, slow)
        release.set()
        self.assertTrue(done.wait(1))
        # Join the same worker through the normal path before temp directory cleanup.
        loading.report(self.directory.name, self.ctx, self.build)

    def test_expired_cache_is_not_served(self):
        cache.save(self.directory.name, self.ctx, *self.build(), now=time.time()-5*86400)
        result = loading.report(self.directory.name, self.ctx,
                                lambda: ({}, {'ok': True, 'meds': []}))
        self.assertEqual(result['meds'], [])


class RequestBudgetTests(unittest.TestCase):
    def helper(self):
        # Extract the network helper without starting the server or reading patient data.
        import ast
        import json
        import socket
        import ssl
        import urllib.request
        import urllib.error
        from pathlib import Path
        from unittest.mock import Mock
        tree = ast.parse(Path(__file__).with_name('bkn_ks_server.py').read_text(encoding='utf-8'))
        names = {'_arcus_post_json', '_is_transient_net_err'}
        module = ast.Module(body=[n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in names], type_ignores=[])
        namespace = dict(json=json, socket=socket, ssl=ssl, urllib=urllib,
                         time=Mock(time=Mock(return_value=0), sleep=Mock()),
                         _arcus_headers=lambda ctx: {}, _record_arcus_call=Mock())
        exec(compile(module, '<network-helper>', 'exec'), namespace)
        return namespace

    def test_report_retries_once_with_twelve_seconds(self):
        ns = self.helper()
        with patch('urllib.request.urlopen', side_effect=TimeoutError('slow')) as request:
            with self.assertRaises(TimeoutError):
                ns['_arcus_post_json']('https://example.invalid', {'_hmShortRequest': True}, {})
            self.assertEqual(request.call_count, 2)
            self.assertTrue(all(c.kwargs['timeout'] == 12 for c in request.call_args_list))

    def test_http_errors_not_retried_and_defaults_unchanged(self):
        import urllib.error
        ns = self.helper()
        with patch('urllib.request.urlopen', side_effect=urllib.error.HTTPError('x', 401, 'expired', {}, None)) as request:
            with self.assertRaises(urllib.error.HTTPError):
                ns['_arcus_post_json']('https://example.invalid', {'_hmShortRequest': True}, {})
            self.assertEqual(request.call_count, 1)
        with patch('urllib.request.urlopen', side_effect=TimeoutError('slow')) as request:
            with self.assertRaises(TimeoutError):
                ns['_arcus_post_json']('https://example.invalid', {}, {})
            self.assertEqual(request.call_count, 3)
            self.assertTrue(all(c.kwargs['timeout'] == 30 for c in request.call_args_list))


if __name__ == '__main__':
    unittest.main()
