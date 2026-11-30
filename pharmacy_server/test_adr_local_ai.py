import json
import os
import threading
import unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from unittest.mock import patch

import adr_local_ai as adr
import bkn_ks_server
import local_ai_chat


class AdrLocalAiTests(unittest.TestCase):
    def setUp(self):
        self.reply = {'findings': [
            {'symptom': 'ผื่น', 'quote': 'ไม่มีผื่น', 'onsetText': '', 'certainty': 'negated'},
            {'symptom': 'คัน', 'quote': 'มีอาการคันเมื่อคืน', 'onsetText': 'เมื่อคืน', 'certainty': 'reported'},
        ]}

    def test_disabled_by_default_and_rejects_any_external_case(self):
        with patch.dict(os.environ, {'BKN_ADR_AI_DEMO': '0'}), patch.object(local_ai_chat, 'generate') as generate:
            self.assertEqual(adr.extract({})[0], 503)
            with patch.dict(os.environ, {'BKN_ADR_AI_DEMO': '1'}):
                self.assertEqual(adr.extract({'patientuid': 'synthetic'})[0], 400)
            generate.assert_not_called()

    def test_evidence_order_negation_and_recorded_vs_reported_time(self):
        response = {'reply': json.dumps({'rash': 'negated', 'itch': 'reported'}), 'truncated': False}
        with patch.dict(os.environ, {'BKN_ADR_AI_DEMO': '1'}), patch.object(local_ai_chat, 'generate', return_value=(200, response)) as generate:
            status, result = adr.extract({})
        self.assertEqual(status, 200)
        onset, negated = result['findings']
        note = result['case']['sources'][2]
        self.assertEqual(onset['onsetText'], 'เมื่อคืน')
        self.assertNotEqual(note['at'], note['modifiedAt'])
        self.assertEqual(negated['certainty'], 'negated')
        self.assertEqual(note['text'][negated['spanStart']:negated['spanEnd']], 'ไม่มีผื่น')
        self.assertEqual(negated['sourceId'], note['id'])
        self.assertEqual(generate.call_args.kwargs['response_format']['type'], 'json_schema')
        self.assertNotIn(note['id'], str(generate.call_args.args))

    def test_rejects_fabricated_spans_dates_and_fields(self):
        note = adr.CASE['sources'][2]
        for invalid in ({'quote': 'บวม'}, {'onsetText': '2026-11-29'}, {'sourceId': 'fictional'}):
            bad = self.reply['findings'][0] | invalid
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                adr.validate_findings(json.dumps({'findings': [bad]}), note)
        for invalid in ('{"rash":"yes","itch":"reported"}', '{"rash":"negated","unknown":"reported"}'):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                adr.classify_findings(invalid, note)
        findings = adr.classify_findings('{"rash":"omit","itch":"uncertain"}', note)
        self.assertEqual([row['certainty'] for row in findings], ['uncertain', 'omit'])

    def test_chat_and_adr_share_capacity_and_adr_rejects_truncated_json(self):
        with patch.dict(os.environ, {'BKN_ADR_AI_DEMO': '1'}):
            with local_ai_chat._model_slot:
                self.assertEqual(adr.extract({})[0], 429)
            response = {'reply': json.dumps(self.reply), 'truncated': True}
            with patch.object(local_ai_chat, 'generate', return_value=(200, response)):
                self.assertEqual(adr.extract({})[0], 502)

    def test_pilot_http_route_rejects_website_origin(self):
        with ThreadingHTTPServer(('127.0.0.1', 0), bkn_ks_server.Handler) as server, \
                patch.object(bkn_ks_server.Handler, 'log_message'), \
                patch.object(adr, 'extract', return_value=(200, {'fixture': True})) as extract:
            worker = threading.Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                for origin, status in [('http://site.invalid', 403), ('chrome-extension://' + 'a' * 32, 200)]:
                    connection = HTTPConnection('127.0.0.1', server.server_port, timeout=5)
                    try:
                        connection.request('POST', '/api/adr-ai/demo/extract', '{}', {
                            'Content-Type': 'application/json', 'Origin': origin,
                        })
                        response = connection.getresponse()
                        self.assertEqual(response.status, status)
                        self.assertEqual(response.getheader('Cache-Control'), 'no-store')
                        response.read()
                    finally:
                        connection.close()
                extract.assert_called_once_with({})
            finally:
                server.shutdown()
                worker.join()


if __name__ == '__main__':
    unittest.main()
