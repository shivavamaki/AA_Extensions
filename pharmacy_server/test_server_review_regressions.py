"""Server review regressions: synthetic records and temporary storage only."""
import builtins
import copy
import json
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import bkn_ks_server as app
import iv_atb_scan as scan
import iv_worklist as iv


class ServerReviewTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix='server-review-test-')
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.date = '2026-10-19'
        self.row = dict(id='IV-20261019-0001', date=self.date,
            patientuid='a'*24, patientvisituid='b'*24, hn='TEST', visitNo='I48-26-000001',
            orderItemId='d'*24, status='pending', slot='23:59',
            dueAt=self.date+'T23:59:00+07:00', note='Keep note', auditLog=[],
            drug=dict(code='011001', name='Synthetic medicine A', dose='1 g', freq='Every 24 Hours'))
        for target, attribute, value in (
                (iv, 'find_prep', None), (app, '_log_opd_queue', None),
                (app, '_record_request', None)):
            mock = patch.object(target, attribute, return_value=value)
            mock.start()
            self.addCleanup(mock.stop)
        for attribute, value in (('OPD_QUEUE_DIR', self.root), ('IV_WORKLIST_DIR', self.root/'iv-worklist')):
            mock = patch.object(app, attribute, value)
            mock.start()
            self.addCleanup(mock.stop)
        mock = patch.object(app, '_bangkok_today', return_value=self.date)
        mock.start()
        self.addCleanup(mock.stop)

    @staticmethod
    def write(path, value):
        path.write_text(json.dumps(value), encoding='utf-8')

    def save(self, rows=None):
        iv.save_day(self.root, self.date, copy.deepcopy(rows if rows is not None else [self.row]), self.write)

    def sync(self, incoming, additive=True):
        return iv.sync_doses(self.root, incoming, self.write, self.date, additive=additive)

    def test_shared_code_never_merges_distinct_medicines(self):
        self.save()
        other = copy.deepcopy(self.row)
        other.update(orderItemId='emar:TEST:other', patientvisituid='')
        other['drug']['name'] = 'Synthetic medicine B'
        self.assertFalse(iv.same_medicine(self.row, other))
        self.assertEqual(self.sync([other])['added'], 1)
        saved = iv.load_day(self.root, self.date)
        self.assertEqual({r['drug']['name'] for r in saved}, {'Synthetic medicine A', 'Synthetic medicine B'})
        self.assertEqual(saved[0]['orderItemId'], self.row['orderItemId'])

    def test_scan_bridge_does_not_match_distinct_names_by_shared_code(self):
        manual = copy.deepcopy(self.row)
        manual.update(orderItemId='emar:TEST:A', patientvisituid='')
        incoming = copy.deepcopy(self.row)
        incoming['drug']['name'] = 'Synthetic medicine B'
        output, skipped = scan.prepare_import([incoming], [manual], 'Staff')
        self.assertEqual(skipped, 0)
        self.assertEqual(output[0]['orderItemId'], incoming['orderItemId'])

    def test_same_name_and_equivalent_dose_still_match(self):
        other = copy.deepcopy(self.row)
        other['drug'].update(name=' synthetic   MEDICINE a ', dose='1000 mg')
        self.assertTrue(iv.same_medicine(self.row, other))
        other['drug']['code'] = 'different'
        self.assertFalse(iv.same_medicine(self.row, other))

    def test_reimport_after_time_correction_does_not_create_another_daily_dose(self):
        self.save()
        corrected, error = iv.reschedule_dose(self.root, self.row['id'], '14:00', '23:59', 'Staff', self.write, self.date)
        self.assertFalse(error)
        output, skipped = scan.prepare_import([copy.deepcopy(self.row)], [corrected], 'Staff')
        self.assertEqual((output, skipped), ([], 1))
        # Direct sync callers must also preserve the correction, including a full sync.
        result = self.sync([copy.deepcopy(self.row)], additive=False)
        self.assertEqual((result['added'], result['cancelled']), (0, 0))
        self.assertEqual(iv.load_day(self.root, self.date), [corrected])

    def test_duplicate_resolution_and_legacy_time_corrections_survive_reimport(self):
        manual = copy.deepcopy(self.row)
        manual.update(id='IV-20261019-0002', orderItemId='emar:TEST:A', patientvisituid='', slot='14:00')
        self.save([self.row, manual])
        corrected, error = iv.reconcile_duplicate(self.root, self.row['id'], manual['id'], 'Staff', self.write, self.date)
        self.assertFalse(error)
        corrected.pop('administrationTimeCorrectedAt')
        self.save([corrected])
        self.assertEqual(self.sync([copy.deepcopy(self.row)])['added'], 0)
        self.assertEqual(iv.load_day(self.root, self.date), [corrected])

    def test_multi_dose_schedules_still_allow_distinct_times(self):
        self.row['drug']['freq'] = 'Every 6 hours'
        self.save()
        other = copy.deepcopy(self.row)
        other['slot'] = '14:00'
        self.assertEqual(self.sync([other])['added'], 1)

    def test_corrupt_or_wrong_shape_queue_is_never_overwritten(self):
        self.save()
        target = self.root/'iv-worklist'/f'{self.date}.json'
        for contents in ('{invalid', '{}', '[null]'):
            with self.subTest(contents=contents):
                target.write_text(contents, encoding='utf-8')
                with self.assertRaises(iv.QueueReadError):
                    self.sync([self.row])
                self.assertEqual(target.read_text(encoding='utf-8'), contents)

    def test_transient_read_denial_preserves_workflow_history(self):
        self.row.update(status='checked', preparedBy='Preparer', checkedBy='Checker',
            preparedAt=self.date+'T10:00:00+07:00', auditLog=[{'action': 'Checked (second person)'}])
        self.save()
        target = self.root/'iv-worklist'/f'{self.date}.json'
        before = target.read_bytes()
        original_open = builtins.open
        def denied(path, *args, **kwargs):
            if Path(path) == target:
                raise PermissionError('Synthetic transient read denial')
            return original_open(path, *args, **kwargs)
        with patch('builtins.open', side_effect=denied):
            with self.assertRaises(iv.QueueReadError):
                self.sync([self.row])
        self.assertEqual(target.read_bytes(), before)

    def test_missing_day_can_still_be_created(self):
        self.assertEqual(iv.load_day(self.root, self.date), [])
        self.assertEqual(self.sync([self.row])['added'], 1)

    def handler(self, route, body):
        responses = []
        handler = SimpleNamespace(
            _handle_medication_preparation=lambda: False,
            _handle_mobile_preparation_auto=lambda: False,
            _handle_report_session=lambda: False,
            parse_route=lambda: (route, None, None),
            _read_json_body=lambda: copy.deepcopy(body),
            _is_trusted_extension=lambda: True,
            _require=lambda *args: True,
            send_json=lambda code, value: responses.append((code, value)))
        return handler, responses

    def test_unreadable_queue_returns_503_without_changing_file(self):
        self.save()
        target = self.root/'iv-worklist'/f'{self.date}.json'
        target.write_text('{invalid', encoding='utf-8')
        handler, responses = self.handler('iv-worklist-sync', {'date': self.date, 'rows': [self.row], 'additive': True})
        app.Handler.do_POST(handler)
        self.assertEqual(responses[0][0], 503)
        self.assertEqual(target.read_text(encoding='utf-8'), '{invalid')

    def run_race(self, actions):
        rendezvous = threading.Barrier(len(actions))
        read_barrier = threading.Barrier(2)
        original_load = app._load_opd_queue_day
        def simultaneous_load(day):
            result = original_load(day)
            # Without a transaction lock both readers reach this barrier with the
            # same snapshot. With the lock, the first times out, then the next
            # reader sees its committed write.
            try:
                read_barrier.wait(timeout=0.15)
            except threading.BrokenBarrierError:
                pass
            return result
        def run(action):
            rendezvous.wait(timeout=3)
            return action()
        with patch.object(app, '_load_opd_queue_day', side_effect=simultaneous_load):
            with ThreadPoolExecutor(max_workers=len(actions)) as pool:
                return list(pool.map(run, actions))

    def test_concurrent_opd_additions_keep_both_cases_with_unique_ids(self):
        results = self.run_race([
            lambda: app.add_opd_queue_case({'hn': 'TEST-A'}),
            lambda: app.add_opd_queue_case({'hn': 'TEST-B'})])
        self.assertEqual(len({r['id'] for r in results}), 2)
        self.assertEqual({r['hn'] for r in app._load_opd_queue_day(self.date)}, {'TEST-A', 'TEST-B'})

    def test_simultaneous_same_visit_submissions_keep_duplicate_guard_atomic(self):
        body = dict(hn='TEST', patientvisituid='b'*24, meds=[{'drug': 'Synthetic IV'}])
        first, responses_a = self.handler('opd-queue', body)
        second, responses_b = self.handler('opd-queue', body)
        self.run_race([lambda: app.Handler.do_POST(first), lambda: app.Handler.do_POST(second)])
        self.assertEqual(sorted([responses_a[0][0], responses_b[0][0]]), [201, 409])
        self.assertEqual(len(app._load_opd_queue_day(self.date)), 1)

    def test_concurrent_completion_and_addition_preserve_both_changes(self):
        case = app.add_opd_queue_case({'hn': 'TEST-A'})
        self.run_race([
            lambda: app.complete_opd_queue_case(case['id'], 'Staff'),
            lambda: app.add_opd_queue_case({'hn': 'TEST-B'})])
        rows = app._load_opd_queue_day(self.date)
        self.assertEqual(len(rows), 2)
        self.assertEqual(next(r for r in rows if r['id'] == case['id'])['status'], 'completed')

    def test_opd_resend_does_not_keep_a_stale_arcus_order_reference(self):
        case = app.add_opd_queue_case({'hn': 'TEST', 'arcusOrderNumber': ' o2612150003 '})
        self.assertEqual(case['arcusOrderNumber'], 'O2612150003')
        updated = app.update_opd_queue_case(case['id'], {'arcusOrderNumber': 'E2612150003'})
        self.assertEqual(updated['arcusOrderNumber'], 'E2612150003')
        updated = app.update_opd_queue_case(case['id'], {'arcusOrderNumber': case['id']})
        self.assertEqual(updated['arcusOrderNumber'], '')
        self.assertEqual(app._load_opd_queue_day(self.date)[0]['arcusOrderNumber'], '')

    def test_opd_summary_keeps_queue_fields_and_leaves_default_response_intact(self):
        case = app.add_opd_queue_case({'hn': 'TEST', 'arcusOrderNumber': 'O2612150003',
            'meds': [{'drug': 'Synthetic medicine'}], 'context': {'diagnosis': 'Synthetic diagnosis'}})
        handler, responses = self.handler('opd-queue', {})
        handler._serve_iv_presets = handler._serve_hm_pilot = lambda: False
        handler.path = '/api/opd-queue?view=summary'
        app.Handler.do_GET(handler)
        handler.path = '/api/opd-queue'
        app.Handler.do_GET(handler)
        (summary_status, summary), (full_status, full) = responses
        self.assertEqual((summary_status, full_status), (200, 200))
        self.assertEqual(summary['queue'][0]['arcusOrderNumber'], case['arcusOrderNumber'])
        self.assertNotIn('meds', summary['queue'][0])
        self.assertNotIn('context', summary['queue'][0])
        self.assertEqual(full['queue'], [case])
        self.assertEqual(summary['stats'], full['stats'])


if __name__ == '__main__':
    unittest.main()
