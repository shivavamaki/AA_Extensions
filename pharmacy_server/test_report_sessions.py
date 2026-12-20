import json
import io
import tempfile
import time
import unittest
import threading
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from report_sessions import ReportSessions, SessionError

class SessionsTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.ctx=dict(patientuid='test-patient', patientvisituid='test-visit', incusToken='DO-NOT-PERSIST')
        self.req=dict(schemaVersion=1,reportType='home-med-ipd',identity=dict(patientUid='test-patient',visitUid='test-visit'))
        self.store=ReportSessions(self.tmp.name,lambda r,c:dict(ok=True,meds=[dict(code='test',quantity='1')]),self.write)
    def tearDown(self): self.tmp.cleanup()
    def write(self,p,d): p.write_text(json.dumps(d),encoding='utf-8')
    def ready(self,doc,owner='alice'):
        for _ in range(200):
            doc=self.store.get(owner,doc['id'])
            if doc['status']!='building':return doc
            time.sleep(.01)
        self.fail('worker did not finish')
    def test_build_edit_conflict_refresh(self):
        doc=self.ready(self.store.create('alice',self.req,self.ctx))
        self.assertEqual(doc['status'],'ready')
        self.assertNotIn('DO-NOT-PERSIST',Path(self.tmp.name,doc['id']+'.json').read_text())
        original=doc['source']
        saved=self.store.save('alice',doc['id'],doc['revision'],{'medicines':[{'code':'test','quantity':'2'}]})
        self.assertEqual(saved['source'],original)
        with self.assertRaises(SessionError) as e:self.store.save('alice',doc['id'],doc['revision'],{'medicines':[]})
        self.assertEqual(e.exception.status,409)
        refreshed=self.ready(self.store.refresh('alice',doc['id'],saved['revision'],self.ctx))
        self.assertEqual(refreshed['edits'],{})
    def test_hosted_edit_roundtrip(self):
        doc=self.ready(self.store.create('alice',self.req,self.ctx))
        edits={'medicines':[{'code':'test','quantity':'2 tablets','instruction':'edited',
            'instructionEdited':True,'takeUntilFinished':True,'continueTicks':{'2026-09-14|am':True},
            'adminInstruction':'test administration','comments':'test comment'}], 'pharmNote':'synthetic note'}
        saved=self.store.save('alice',doc['id'],doc['revision'],edits)
        self.assertEqual(self.store.get('alice',doc['id'])['edits'],edits)
        with self.assertRaises(SessionError):
            self.store.save('alice',doc['id'],saved['revision'],{'medicines':[{'incusToken':'secret'}]})

    def session_request(self, method, path, body, declared_length=None):
        import bkn_ks_server as app
        stream = io.BytesIO(body)
        responses = []
        length = len(body) if declared_length is None else declared_length
        handler = SimpleNamespace(path=path, command=method, rfile=stream,
                                  headers={'Content-Length': str(length)},
                                  send_json=lambda status, result: responses.append((status, result)))
        handler._read_json_body = lambda: app.Handler._read_json_body(handler)
        with patch.object(app, '_report_sessions', return_value=self.store):
            self.assertTrue(app.Handler._handle_report_session(handler))
        status, result = responses[0]
        return status, result, stream.tell()

    def test_large_legacy_reconcile_context_build_and_refresh(self):
        snapshot = {'medreconcile': {'medicationitems': [
            {'orderitemname': f'Synthetic medicine {i}', 'unusedMetadata': 'x' * (80*1024)}
            for i in range(16)]}}
        context = dict(self.ctx, medreconcileSnapshot=snapshot)
        body = json.dumps({'request': self.req, 'context': context}).encode()
        self.assertGreater(len(body), 1024*1024)
        status, created, consumed = self.session_request('POST', '/api/report-sessions', body)
        self.assertEqual(status, 202)
        self.assertEqual(consumed, len(body))
        doc = self.ready(created, 'public')
        self.assertEqual(doc['status'], 'ready')
        refresh_body = json.dumps({'expectedRevision': doc['revision'], 'context': context}).encode()
        status, refreshed, consumed = self.session_request('POST', f'/api/report-sessions/{doc["id"]}/refresh', refresh_body)
        self.assertEqual(status, 202)
        self.assertEqual(consumed, len(refresh_body))
        self.assertEqual(self.ready(refreshed, 'public')['status'], 'ready')

    def test_request_body_limits_reject_before_reading(self):
        for method, path, length, limit in (
            ('POST', '/api/report-sessions', 8*1024*1024+1, 8),
            ('POST', '/api/report-sessions/'+'a'*32+'/refresh', 8*1024*1024+1, 8),
            ('PUT', '/api/report-sessions/'+'a'*32+'/edits', 1024*1024+1, 1),
            ('POST', '/api/report-sessions', 0, 8),
        ):
            with self.subTest(method=method, path=path, length=length):
                status, result, consumed = self.session_request(method, path, b'{}', length)
                self.assertEqual(status, 413)
                self.assertIn(f'{limit} MB', result['error'])
                self.assertEqual(consumed, 0)

    def test_calendar_retention(self):
        from datetime import datetime
        from hm_report_cache import THAILAND
        from unittest.mock import patch
        def stamp(day,hour=0):return datetime(2026,9,day,hour,tzinfo=THAILAND).timestamp()
        doc=self.ready(self.store.create('alice',self.req,self.ctx))
        doc['updatedAt']=stamp(13,23)
        self.write(self.store.path(doc['id']),doc)
        self.assertFalse(self.store.expired(doc,stamp(16,23)))
        self.assertTrue(self.store.expired(doc,stamp(17)))
        with patch('report_sessions.time.time',return_value=stamp(17)):
            with self.assertRaises(SessionError) as e:self.store.get('alice',doc['id'])
            self.assertEqual(e.exception.status,410)
        self.store.active.add(doc['id'])
        self.assertEqual(self.store.cleanup(stamp(17,23)),0)
        self.store.active.clear()
        other=Path(self.tmp.name,'unrelated.json');other.write_text('{}')
        self.assertEqual(self.store.cleanup(stamp(17,23)),1)
        self.assertTrue(other.exists())

    def test_persisted_session_reopen(self):
        ctx=dict(self.ctx,diagnosis='synthetic diagnosis',patientName='Test person')
        doc=self.ready(self.store.create('alice',self.req,ctx))
        reloaded=ReportSessions(self.tmp.name,self.store.builder,self.write)
        self.assertEqual(reloaded.get('alice',doc['id'])['displayContext']['diagnosis'],'synthetic diagnosis')
        self.assertNotIn('incusToken',reloaded.get('alice',doc['id'])['displayContext'])

    def test_owner_and_identity(self):
        doc=self.ready(self.store.create('alice',self.req,self.ctx))
        with self.assertRaises(SessionError) as e:self.store.get('bob',doc['id'])
        self.assertEqual(e.exception.status,404)
        with self.assertRaises(SessionError):self.store.create('alice',self.req,dict(self.ctx,patientvisituid='different'))
        with self.assertRaises(SessionError):self.store.get('alice','../file')
    def test_failure_redacted(self):
        def fail(r,c):raise RuntimeError(c['incusToken'])
        self.store.builder=fail
        doc=self.ready(self.store.create('alice',self.req,self.ctx))
        self.assertEqual(doc['status'],'error')
        self.assertNotIn('DO-NOT-PERSIST',json.dumps(doc))
    def test_restart(self):
        doc=self.ready(self.store.create('alice',self.req,self.ctx))
        doc['status']='building';self.store.persist(doc)
        self.assertEqual(self.store.get('alice',doc['id'])['status'],'interrupted')
    def test_concurrent_limit(self):
        event=threading.Event()
        self.store.builder=lambda r,c:(event.wait(2),{'ok':True})[1]
        docs=[]
        try:
            for _ in range(4):docs.append(self.store.create('alice',self.req,self.ctx))
            with self.assertRaises(SessionError) as e:self.store.create('alice',self.req,self.ctx)
            self.assertEqual(e.exception.status,503)
        finally:
            event.set()
            for d in docs:self.ready(d)

if __name__=='__main__': unittest.main()


class ReportErrorTests(unittest.TestCase):
    def test_proxy_error_has_actionable_message(self):
        import urllib.error
        from report_sessions import report_error_message
        message = report_error_message(urllib.error.URLError('Tunnel connection failed: 407 Proxy Authorization Required'))
        self.assertIn('proxy authentication', message)
        self.assertIn('407', message)
        self.assertNotIn('session expired', message)

    def test_unknown_error_does_not_expose_details(self):
        from report_sessions import report_error_message
        self.assertNotIn('secret', report_error_message(ValueError('secret')))
