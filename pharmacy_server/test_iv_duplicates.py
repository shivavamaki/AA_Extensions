"""Duplicate eMAR/scan identity regression tests, isolated temporary queue."""
import copy
import json
import tempfile
import unittest
from pathlib import Path
import iv_worklist as iv

class DuplicateTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(prefix='iv-duplicate-');self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name);self.date='2026-10-19'
        self.primary=dict(id='IV-20261019-0001',date=self.date,patientuid='a'*24,patientvisituid='b'*24,
            hn='TEST',visitNo='I48-26-000001',orderItemId='d'*24,status='ordered',slot='23:59',
            dueAt=self.date+'T23:59:00+07:00',room='410',ward='Ward 4',
            preparedAt=self.date+'T15:05:00+07:00',expiresAt='2026-10-26T15:05:00+07:00',
            preparedBy='Preparer',checkedBy=None,note='Keep preparation note',auditLog=[],
            drug=dict(name='Synthetic IV',dose='1000 Milligram',freq='Every 24 Hours',solvent='SWI',stabilityHours=168))
        self.manual=dict(copy.deepcopy(self.primary),id='IV-20261019-0002',patientvisituid='',patientuid=None,
            orderItemId='emar:TEST:Synthetic IV',slot='14:00',dueAt=self.date+'T14:00:00+07:00',preparedAt=None,expiresAt=None,note='')
        self.save([self.primary])
    @staticmethod
    def write(path,value):path.write_text(json.dumps(value),encoding='utf-8')
    def save(self,rows):iv.save_day(self.root,self.date,copy.deepcopy(rows),self.write)
    def sync(self,row):return iv.sync_doses(self.root,[copy.deepcopy(row)],self.write,self.date,additive=True)
    def test_same_slot_manual_add_reuses_scanned_identity(self):
        manual=dict(self.manual,slot='23:59:00')
        self.assertEqual(self.sync(manual)['added'],0)
        rows=iv.load_day(self.root,self.date)
        self.assertEqual(len(rows),1)
        for key in ('preparedAt','expiresAt','note','drug','id'):self.assertEqual(rows[0][key],self.primary[key])
    def test_changed_daily_time_blocks_extra_add_without_mutation(self):
        result=self.sync(self.manual)
        self.assertTrue(result['error']);self.assertEqual(result['added'],0)
        self.assertEqual(iv.load_day(self.root,self.date),[self.primary])
    def test_explicit_reschedule_preserves_preparation(self):
        row,error=iv.reschedule_dose(self.root,self.primary['id'],'14:00','23:59','Staff',self.write,self.date)
        self.assertFalse(error);self.assertEqual(row['slot'],'14:00')
        for key in ('preparedAt','expiresAt','note','drug','id','preparedBy'):self.assertEqual(row[key],self.primary[key])
        self.assertEqual(self.sync(self.manual)['added'],0)
    def test_existing_duplicate_can_be_resolved_with_audit(self):
        self.save([self.primary,self.manual])
        row,error=iv.reconcile_duplicate(self.root,self.primary['id'],self.manual['id'],'Staff',self.write,self.date)
        self.assertFalse(error);self.assertEqual(row['slot'],'14:00')
        self.assertEqual(row['preparedAt'],self.primary['preparedAt'])
        saved=iv.load_day(self.root,self.date)
        self.assertEqual(len([r for r in saved if not r.get('removedAt')]),1)
        self.assertEqual(saved[1]['duplicateOf'],self.primary['id'])
        self.assertTrue(saved[0]['auditLog']);self.assertTrue(saved[1]['auditLog'])
    def test_prepared_manual_duplicate_is_never_removed_automatically(self):
        self.save([self.primary,dict(self.manual,preparedAt=self.primary['preparedAt'])])
        self.assertTrue(iv.reconcile_duplicate(self.root,self.primary['id'],self.manual['id'],'Staff',self.write,self.date)[1])
    def test_ambiguous_same_medicine_orders_not_guessed(self):
        self.save([self.primary,dict(self.primary,id='IV-20261019-0003',orderItemId='e'*24),self.manual])
        self.assertTrue(self.sync(self.manual)['error'])
        self.assertTrue(iv.reconcile_duplicate(self.root,self.primary['id'],self.manual['id'],'Staff',self.write,self.date)[1])
    def test_distinct_admissions_with_same_hn_stay_separate(self):
        self.save([self.manual])
        self.assertEqual(self.sync(dict(self.manual,visitNo='I48-26-000002'))['added'],1)
        self.assertEqual(len(iv.load_day(self.root,self.date)),2)
    def test_q6h_different_slots_are_not_duplicates(self):
        self.primary['drug']['freq']='Every 6 hours';self.manual['drug']['freq']='Every 6 hours'
        self.save([self.primary]);self.assertEqual(self.sync(self.manual)['added'],1)
    def test_duplicate_cannot_advance_to_preparation(self):
        self.save([dict(self.primary,status='pending'),self.manual])
        row,error=iv.apply_transition(self.root,self.primary['id'],'preparing','Staff',self.write,date_str=self.date)
        self.assertTrue(error);self.assertIsNone(row)

    def test_stale_time_confirmation_rejected(self):
        self.assertTrue(iv.reschedule_dose(self.root,self.primary['id'],'14:00','06:00','Staff',self.write,self.date)[1])

class DuplicateHttpTests(unittest.TestCase):
    def test_sync_conflict_and_explicit_resolution_routes(self):
        import threading
        import urllib.request
        import urllib.error
        from http.server import ThreadingHTTPServer
        from unittest.mock import patch
        import bkn_ks_server as app
        fixture=DuplicateTests();fixture.setUp()
        try:
            with patch.object(app.Handler,'_is_trusted_extension',return_value=True), patch.object(app,'IV_WORKLIST_DIR',fixture.root/'iv-worklist'), patch.object(app,'_record_request'):
                server=ThreadingHTTPServer(('127.0.0.1',0),app.Handler)
                worker=threading.Thread(target=server.serve_forever,daemon=True);worker.start()
                def request(suffix,method,body):
                    req=urllib.request.Request(f'http://127.0.0.1:{server.server_port}/api/iv-worklist/{suffix}',method=method,data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
                    try:
                        with urllib.request.urlopen(req,timeout=5) as response:return response.status,json.load(response)
                    except urllib.error.HTTPError as response:return response.code,json.load(response)
                try:
                    with urllib.request.urlopen(f'http://127.0.0.1:{server.server_port}/api/iv-worklist/capabilities',timeout=5) as response:
                        self.assertIn('resolve-duplicate',json.load(response)['actions'])
                    status,error=request(fixture.primary['id'],'PUT',dict(action='not-supported'))
                    self.assertEqual(status,400);self.assertIn('Unsupported IV action',error['error'])
                    status,result=request('sync','POST',dict(date=fixture.date,rows=[fixture.manual],additive=True))
                    self.assertEqual(status,409);self.assertEqual(result['added'],0)
                    fixture.save([fixture.primary,fixture.manual])
                    status,row=request(fixture.primary['id'],'PUT',dict(date=fixture.date,action='resolve-duplicate',duplicateId=fixture.manual['id'],user='Staff'))
                    self.assertEqual(status,200);self.assertEqual(row['slot'],'14:00')
                    self.assertEqual(row['preparedAt'],fixture.primary['preparedAt'])
                finally:server.shutdown();server.server_close();worker.join(timeout=5)
        finally:fixture.doCleanups()

if __name__=='__main__':unittest.main()
