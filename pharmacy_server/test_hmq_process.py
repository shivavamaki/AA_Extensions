"""Synthetic shared HM Process/dashboard checks; no production data."""
import copy
import json
import tempfile
from pathlib import Path
import unittest
from unittest.mock import patch
import bkn_ks_server as app

class HmqProcessTests(unittest.TestCase):
    def setUp(self):
        self.entry = {'id': 'HMQ-20261014-0001', 'hn': '48-26-0000001', 'createdAt': '2026-10-13T20:00:00Z'}
        self.record = {'visitid': 'I48-26-000001', 'hn': self.entry['hn'], 'startedAt': '2026-10-13T20:00:00Z',
            'checklist': {'medReturned': True, 'hasAtb': None},
            'steps': {'medReconcile': 'pending', 'allocateDispensed': 'done'},
            'note': 'Existing note', 'auditLog': [], 'incusToken': 'private'}

    def test_historical_discharge_detection_does_not_inflate_today(self):
        entry = dict(self.entry, status='done', createdAt='2026-08-01T08:00:00Z',
                     completedAt='2026-10-15T08:00:00Z', auditLog=[{
                         'action': 'Automatically completed - Medical Discharge detected'}])
        self.assertEqual(app.hmq_reporting_stamp(entry), entry['createdAt'])
        entry['preDcAt'] = '2026-10-14T08:00:00Z'
        self.assertEqual(app.hmq_reporting_stamp(entry), entry['completedAt'])
        entry.pop('preDcAt')
        entry['auditLog'].append({'action': 'Completed'})
        self.assertEqual(app.hmq_reporting_stamp(entry), entry['completedAt'])
        entry['status'] = 'predc'
        self.assertEqual(app.hmq_reporting_stamp(entry), entry['createdAt'])

    def test_link_uses_unique_bangkok_day_or_explicit_visit(self):
        self.assertIs(app.hmq_process_record(self.entry, [self.record]), self.record)
        other = dict(self.record, visitid='I48-26-000002')
        self.assertIsNone(app.hmq_process_record(self.entry, [self.record, other]))
        self.entry['visitid'] = self.record['visitid']
        self.assertIs(app.hmq_process_record(self.entry, [other, self.record]), self.record)
        self.assertIsNone(app.hmq_process_record(self.entry, [dict(self.record, hn='other')]))

    def test_cross_day_admission_matches_only_unique_spanning_record(self):
        record = dict(self.record, startedAt='2026-10-06T08:23:00Z', updatedAt='2026-10-14T08:35:00Z')
        self.assertIs(app.hmq_process_record(self.entry, [record]), record)
        other = dict(record, visitid='I48-26-000002')
        self.assertIsNone(app.hmq_process_record(self.entry, [record, other]))
        self.assertIsNone(app.hmq_process_record(self.entry, [dict(record, updatedAt='2026-10-07T00:00:00Z')]))

    def test_manual_patch_preserves_automatic_fields_other_steps_and_note(self):
        with patch.object(app, 'load_hmq_entry', return_value=self.entry), patch.object(app, 'load_all_hmr', return_value=[self.record]), patch.object(app, 'save_hmr') as save, patch.object(app, 'save_hmq_entry'):
            result, error = app.save_hmq_manual(self.entry['id'], {'field': 'hasAtb', 'value': False, 'user': 'Synthetic staff'})
            self.assertIsNone(error)
            self.assertIs(result['checklist']['hasAtb'], False)
            self.assertIs(result['checklist']['medReturned'], True)
            self.assertEqual(result['steps']['allocateDispensed'], 'done')
            self.assertEqual(result['note'], 'Existing note')
            self.assertEqual(result['auditLog'][-1]['user'], 'Synthetic staff')
            self.assertEqual(self.entry['visitid'], self.record['visitid'])
            save.assert_called_once()

    def test_rejects_auto_edits_bad_values_and_missing_actor(self):
        with patch.object(app, 'load_hmq_entry', return_value=self.entry), patch.object(app, 'load_all_hmr', return_value=[self.record]), patch.object(app, 'save_hmr') as save:
            for body in [{'field': 'medReturned', 'value': False, 'user': 'Test'}, {'field': 'hasAtb', 'value': 'false', 'user': 'Test'}, {'field': 'controlledRemaining', 'value': False, 'user': 'Test'}, {'field': 'medReconcile', 'value': 'bad', 'user': 'Test'}, {'field': 'hasAtb', 'value': True, 'user': ''}]:
                result, error = app.save_hmq_manual(self.entry['id'], body)
                self.assertIsNone(result)
                self.assertTrue(error)
            save.assert_not_called()

    def test_enrichment_builds_index_once_for_many_rows(self):
        records = [dict(self.record, visitid=f'I48-26-{n:06d}', hn=f'HN-{n}') for n in range(200)]
        entries = [{'id': str(n), 'hn': f'HN-{n}', 'visitid': f'I48-26-{n:06d}', 'createdAt': self.entry['createdAt']} for n in range(200)]
        with patch.object(app, 'load_all_hmr', return_value=records), patch.object(app, '_bangkok_date_of', wraps=app._bangkok_date_of) as dates:
            app.hmq_with_process(entries)
            self.assertEqual(dates.call_count, len(records))
            self.assertTrue(all(e['hmProcess'] for e in entries))

    def test_cache_evicts_one_old_parse_and_keeps_recent_files(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(app, '_JSON_CACHE', {}), patch.object(app, '_JSON_CACHE_MAX', 2):
            paths = [Path(directory) / f'{n}.json' for n in range(3)]
            for n, path in enumerate(paths):
                path.write_text(json.dumps({'n': n}), encoding='utf-8')
            app._load_json_cached(paths[0])
            app._load_json_cached(paths[1])
            app._load_json_cached(paths[0])  # first file is now most recently used
            app._load_json_cached(paths[2])
            retained = {key[0] for key in app._JSON_CACHE}
            self.assertEqual(retained, {str(paths[0]), str(paths[2])})

    def test_public_view_omits_session_secrets(self):
        with patch.object(app, 'load_all_hmr', return_value=[self.record]):
            view = app.hmq_with_process([copy.deepcopy(self.entry)])[0]['hmProcess']
            self.assertNotIn('incusToken', view)
            self.assertEqual(view['visitid'], self.record['visitid'])

if __name__ == '__main__':
    unittest.main()
