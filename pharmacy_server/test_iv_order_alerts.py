"""ArcusAir change alerts only: synthetic orders and temporary queue files."""
import copy
import json
import tempfile
import unittest
from pathlib import Path
import iv_atb_scan as scan
import iv_worklist as iv

class OrderAlertTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(prefix='iv-alerts-');self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name);self.date='2026-10-19'
        self.patient=dict(patientuid='a'*24,patientvisituid='b'*24,visitNo='I48-26-000001',hn='TEST',room='401',ward='Ward 4')
        self.row=dict(self.patient,id='IV-20261019-0001',orderItemId='d'*24,date=self.date,status='preparing',slot='18:00',
            drug=dict(name='Synthetic IV',dose='1 g',freq='Every 24 Hours'),preparedAt='2026-10-19T12:00:00+07:00',
            expiresAt='2026-10-20T12:00:00+07:00',note='Keep note',auditLog=[])
        self.order=dict(orderItemId='d'*24,name='Synthetic IV',dose='1 g',frequency='Every 24 Hours',slots=['18:00'],reason='')
        iv.save_day(self.root,self.date,[self.row],self.write)
    @staticmethod
    def write(path,value):path.write_text(json.dumps(value),encoding='utf-8')
    def saved(self):return iv.load_day(self.root,self.date)[0]
    def monitor(self,orders=None,patient=None):return scan.record_order_alerts(self.root,patient or self.patient,[self.order] if orders is None else orders,self.write,self.date)
    def test_time_change_is_persistent_deduplicated_and_keeps_prepared_bag(self):
        self.order['slots']=['20:00'];self.assertEqual(self.monitor(),1)
        saved=self.saved();event=saved['orderAlerts'][0]
        self.assertEqual((event['type'],event['from'],event['to']),('slots',['18:00'],['20:00']))
        for key in ('slot','drug','status','preparedAt','expiresAt','note'):self.assertEqual(saved[key],self.row[key])
        self.assertEqual(self.monitor(),0)
        self.assertEqual(len(self.saved()['orderAlerts']),1)
    def test_dose_frequency_room_and_ward_alerts(self):
        self.order.update(dose='2 g',frequency='Every 12 Hours')
        self.assertEqual(self.monitor(patient=dict(self.patient,room='501',ward='Ward 5')),4)
        self.assertEqual({e['type'] for e in self.saved()['orderAlerts']},{'dose','frequency','room','ward'})
    def test_missing_order_alert_does_not_cancel(self):
        self.assertEqual(self.monitor([]),1);self.assertEqual(self.saved()['status'],'preparing')
        self.assertEqual(self.saved()['orderAlerts'][0]['type'],'active')
        self.assertEqual(self.monitor([]),0)
        self.assertEqual(self.monitor(),1)
    def test_acknowledgement_survives_recheck_and_new_change_realerts(self):
        self.order['slots']=['20:00'];self.monitor();event=self.saved()['orderAlerts'][0]
        row,error=iv.acknowledge_order_alert(self.root,self.row['id'],event['id'],'Staff',self.write,self.date)
        self.assertFalse(error);self.assertEqual(row['orderAlerts'][0]['acknowledgedBy'],'Staff')
        self.assertEqual(self.monitor(),0)
        self.order['slots']=['18:00'];self.assertEqual(self.monitor(),1)
        self.order['slots']=['20:00'];self.assertEqual(self.monitor(),1)
        self.assertEqual(len(self.saved()['orderAlerts']),3)
    def test_unrelated_removed_and_terminal_rows_not_monitored(self):
        for changes in (dict(patientvisituid='x',visitNo='OTHER'),dict(removedAt='now'),dict(status='cancelled')):
            iv.save_day(self.root,self.date,[dict(self.row,**changes)],self.write)
            self.assertEqual(self.monitor([]),0)
    def test_missing_roster_is_review_alert_and_not_discharge_action(self):
        self.assertEqual(self.monitor(patient=dict(self.patient,rosterMissing=True)),1)
        self.assertEqual(self.saved()['orderAlerts'][0]['type'],'onBedBoard')
        self.assertEqual(self.saved()['status'],'preparing')
    def test_new_source_order_alert_does_not_import_or_repeat(self):
        other=dict(self.order,orderItemId='e'*24,name='New synthetic IV')
        self.assertEqual(self.monitor([self.order,other]),1)
        self.assertEqual(self.saved()['orderAlerts'][0]['type'],'newOrder')
        self.assertEqual(len(iv.load_day(self.root,self.date)),1)
        self.assertEqual(self.monitor([self.order,other]),0)

    def test_tracked_non_antibiotic_iv_still_monitored(self):
        from test_iv_atb_scan import ScanTests
        fixture=ScanTests();fixture.setUp()
        fixture.item['patientorderitems']['orderitemname']='Synthetic nutrition IV'
        preset=dict(fixture.preset,type='IV')
        args=({'orderitems':[fixture.item]},fixture.patient,lambda *args:preset,'2026-10-15')
        self.assertEqual(scan.candidates(*args),[])
        self.assertEqual(len(scan.candidates(*args,tracked_order_ids={'d'*24})),1)

    def test_emar_override_time_wins_over_unchanged_frequency_master(self):
        from test_iv_atb_scan import ScanTests
        fixture = ScanTests(); fixture.setUp()
        order = fixture.item['patientorderitems']
        order['frequencyuid'][0].update(name='Every 24 Hours', timings=['1970-01-19T16:59:00Z'])
        order['overridefreqtimings'] = [{'timing':'2019-01-19T07:00:00Z'}]
        result = fixture.run_order()[0]
        self.assertEqual(result['slots'], ['14:00'])
        self.row.update(orderItemId=result['orderItemId'], slot='23:59')
        self.row['drug'].update(name=result['name'], dose=result['dose'], freq=result['frequency'])
        iv.save_day(self.root,self.date,[self.row],self.write)
        self.assertEqual(self.monitor([result]), 1)
        event = self.saved()['orderAlerts'][0]
        self.assertEqual((event['type'],event['from'],event['to']),('slots',['23:59'],['14:00']))
        self.assertEqual(self.monitor([result]), 0)
        self.assertEqual(self.saved()['preparedAt'], self.row['preparedAt'])
        order['overridefreqtimings'] = [{'timing':'bad'}]
        with self.assertRaises(ValueError): fixture.run_order()

    def test_every_check_keeps_success_and_failure_history(self):
        self.monitor(); self.monitor()
        scan.record_check_failure(self.root,self.patient,self.write,self.date)
        saved=self.saved()
        self.assertEqual([entry['ok'] for entry in saved['arcusCheckLog']],[True,True,False])
        self.assertTrue(all(entry['ts'] for entry in saved['arcusCheckLog']))
        self.assertEqual(saved['status'],self.row['status'])

    def test_queue_acknowledgement_is_durable_idempotent_and_audited(self):
        key=self.row['id']+':expiry:old:expired'
        for user in ('First staff','Second staff'):
            saved,error=iv.acknowledge_queue_notice(self.root,self.row['id'],key,'Prepared dose expired',user,self.write,self.date)
            self.assertFalse(error)
        saved=self.saved()
        self.assertEqual(saved['queueAlertAcknowledgements'][key]['acknowledgedBy'],'First staff')
        self.assertEqual(len(saved['auditLog']),1)
        self.assertTrue(iv.acknowledge_queue_notice(self.root,self.row['id'],'other:key','Alert','Staff',self.write,self.date)[1])
        self.assertTrue(iv.acknowledge_queue_notice(self.root,self.row['id'],key,'Alert','',self.write,self.date)[1])

    def test_alias_and_scanned_order_share_observation_without_repeat_after_anchor_removal(self):
        alias=copy.deepcopy(self.row)
        alias.update(id='IV-20261019-0002',orderItemId='emar:TEST:Synthetic IV')
        iv.save_day(self.root,self.date,[self.row,alias],self.write)
        self.order['slots']=['20:00']
        self.assertEqual(self.monitor(),1)
        rows=iv.load_day(self.root,self.date)
        self.assertEqual(rows[0]['arcusObserved'],rows[1]['arcusObserved'])
        event=rows[0]['orderAlerts'][0]
        iv.acknowledge_order_alert(self.root,rows[0]['id'],event['id'],'Staff',self.write,self.date)
        rows=iv.load_day(self.root,self.date);rows[0]['removedAt']='now'
        iv.save_day(self.root,self.date,rows,self.write)
        self.assertEqual(self.monitor(),0)

    def test_ack_requires_staff_and_existing_event(self):
        self.assertTrue(iv.acknowledge_order_alert(self.root,self.row['id'],'missing','',self.write,self.date)[1])
        self.assertTrue(iv.acknowledge_order_alert(self.root,self.row['id'],'missing','Staff',self.write,self.date)[1])

if __name__=='__main__':unittest.main()
