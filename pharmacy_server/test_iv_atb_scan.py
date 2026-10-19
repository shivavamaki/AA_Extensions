"""Synthetic scan/import regression checks; never reads or writes production data."""
import copy
import tempfile
import unittest
from pathlib import Path
import iv_atb_scan as scan
import iv_worklist as iv
import json

class ScanTests(unittest.TestCase):
    def setUp(self):
        self.patient = dict(patientuid='a'*24,patientvisituid='b'*24,hn='48-26-000001',visitNo='I48-26-000001',name='Demo',room='801',ward='Ward 8')
        self.preset = dict(type='ATB',adult='NSS 100 mL',child='NSS 50 mL',shelfDays=1)
        self.item = dict(_id='c'*24,patientuid='a'*24,patientvisituid='b'*24,patientorderitems=dict(
            _id='d'*24,orderitemname='Cefazolin 1 g INJ Vial',chargecode='TEST',isactive=True,
            statusuid=[dict(valuedescription='Ordered')],routeuid=[dict(valuedescription='IntraVenously')],
            startdate='2026-10-14T06:47:00Z',dosage=1,dosageUOM=[dict(valuedescription='Gram')],
            frequencyuid=[dict(name='Every 6 hours',type='EXACT TIME',timings=[
                '1969-01-19T17:00:40.249Z','1970-01-19T23:00:40.252Z','1970-01-20T05:00:40.254Z','1969-01-20T11:00:40.255Z'])]))
    def run_order(self, item=None, preset=True):
        return scan.candidates({'orderitems':[item or self.item]},self.patient,lambda *args:self.preset if preset else None,'2026-10-15')
    def test_bedboard_uses_visit_id_and_latest_active_bed(self):
        visit = dict(_id='b'*24,visitid='I48-26-000001',
            patientuid=dict(_id='a'*24,mrn='48-26-000001',localfirstname='Demo',locallastname='Patient',dateofbirth='2018-01-01T00:00:00Z'),
            visitstatusuid=dict(valuedescription='Arrived'),bedoccupancy=[
                dict(isactive=False,startdate='2026-10-15',warduid={'name':'Old ward'},beduid={'name':'999'}),
                dict(isactive=True,startdate='2026-10-14',warduid={'name':'Ward 8'},beduid={'name':'801'})])
        result=scan.bedboard_patients({'patientvisits':[visit]},'2026-10-15')[0]
        self.assertEqual(result['patientvisituid'],'b'*24)
        self.assertEqual(result['patientuid'],'a'*24)
        self.assertEqual(result['room'],'801')
        self.assertTrue(result['isChild'])
        self.assertNotIn('dateofbirth',result)
        visit['visitstatusuid']['valuedescription']='Final Discharge'
        self.assertEqual(scan.bedboard_patients({'patientvisits':[visit]},'2026-10-15'),[])
        with self.assertRaises(ValueError):scan.bedboard_patients({},'2026-10-15')

    def test_times_convert_to_bangkok_and_respect_order_start(self):
        self.assertEqual(self.run_order()[0]['slots'],['00:00','06:00','12:00','18:00'])
        self.item['patientorderitems']['startdate']='2026-10-15T06:47:00Z'
        self.assertEqual(self.run_order()[0]['slots'],['18:00'])
    def test_inactive_stopped_oral_and_saline_not_imported(self):
        for change in [dict(isactive=False),dict(statusuid=[dict(valuedescription='Discontinued')]),dict(routeuid=[dict(valuedescription='Orally')])]:
            item=copy.deepcopy(self.item);item['patientorderitems'].update(change)
            self.assertEqual(self.run_order(item),[])
        self.item['patientorderitems']['orderitemname']='NSS 0.9% INJ'
        self.assertEqual(self.run_order(preset=False),[])
    def test_missing_preset_and_prn_listed_but_blocked(self):
        self.assertEqual(self.run_order(preset=False)[0]['reason'],'Preparation preset required')
        self.item['patientorderitems']['frequencyuid'][0]['type']='PRN'
        self.assertFalse(self.run_order()[0]['rows'])
    def test_wrong_visit_rejected(self):
        self.item['patientvisituid']='e'*24
        with self.assertRaises(ValueError): self.run_order()
    def test_prepared_bag_note_and_emar_identity_preserved(self):
        row=self.run_order()[0]['rows'][0]
        old=dict(row,patientvisituid='legacy',orderItemId='emar:legacy-order',status='sent',note='Keep note')
        old['drug']=dict(row['drug'],dose='old dose')
        result, skipped=scan.prepare_import([row],[old],'Demo staff')
        self.assertEqual(iv.dose_key(result[0]),iv.dose_key(old))
        self.assertEqual(result[0]['drug']['dose'],'old dose')
        self.assertNotIn('note',result[0])
        self.assertEqual(skipped,0)
        self.assertEqual(scan.prepare_import([row],[old,dict(old)],'Staff')[1],1)
    def test_removal_keeps_audit_and_blocks_reimport_and_edits(self):
        def write(path,value):path.write_text(json.dumps(value),encoding='utf-8')
        with tempfile.TemporaryDirectory() as temp:
            data=Path(temp); original=self.run_order()[0]['rows'][0]
            iv.sync_doses(data,[copy.deepcopy(original)],write,'2026-10-15',additive=True)
            saved=iv.load_day(data,'2026-10-15')[0]
            row,error=iv.remove_from_queue(data,saved['id'],'Demo Staff',write,'2026-10-15')
            self.assertIsNone(error)
            self.assertEqual(row['removedBy'],'Demo Staff')
            self.assertEqual(row['auditLog'][-1]['action'],'Removed from IV queue')
            self.assertEqual(iv.remove_from_queue(data,saved['id'],'Demo Staff',write,'2026-10-15')[0]['auditLog'],row['auditLog'])
            incoming,skipped=scan.prepare_import([original],[row],'Demo Staff')
            self.assertEqual(incoming,[]);self.assertEqual(skipped,1)
            self.assertTrue(iv.transition_error(row,'pending'))
            self.assertIsNotNone(iv.patch_fields(data,row['id'],{'note':'mutated'},write,'2026-10-15')[1])
            iv.sync_doses(data,[dict(original,note='overwrite')],write,'2026-10-15',additive=True)
            result=iv.load_day(data,'2026-10-15')
            self.assertEqual(len(result),1)
            self.assertTrue(result[0]['removedAt'])
            self.assertNotEqual(result[0]['note'],'overwrite')

    def test_patient_with_multiple_medicines_keeps_each_unique_dose(self):
        first=self.run_order()[0]['rows'][0]
        other=copy.deepcopy(first);other['orderItemId']='another-order';other['drug']['name']='Another antibiotic'
        incoming,skipped=scan.prepare_import([first,first,other],[],'Demo')
        self.assertEqual(len(incoming),2)
        self.assertEqual(skipped,1)
        self.assertEqual(len({iv.dose_key(row) for row in incoming}),2)

    def test_reimport_is_idempotent_and_does_not_cancel_unrelated_rows(self):
        def write(path,value):path.write_text(json.dumps(value),encoding='utf-8')
        with tempfile.TemporaryDirectory() as temp:
            data=Path(temp); rows=self.run_order()[0]['rows']
            unrelated=dict(rows[0],orderItemId='other')
            iv.sync_doses(data,[unrelated],write, '2026-10-15',additive=True)
            for _ in range(2):
                incoming,_=scan.prepare_import(copy.deepcopy(rows),iv.load_day(data,'2026-10-15'),'Staff')
                iv.sync_doses(data,incoming,write,'2026-10-15',additive=True)
            saved=iv.load_day(data,'2026-10-15')
            self.assertEqual(len(saved),5)
            self.assertTrue(all(r['status']=='ordered' for r in saved))

if __name__=='__main__':unittest.main()
