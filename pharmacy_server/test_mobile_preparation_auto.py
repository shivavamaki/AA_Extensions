import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import concurrent.futures
import threading
import urllib.request
import urllib.error
import mobile_preparation_auto as auto

NOW=1792483200000
SECRET='synthetic-bridge-secret-'+'a'*32


class AutoTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        self.environment=patch.dict(os.environ,{'BRIDGE_SECRET':SECRET,'BKN_MOBILE_ASSIGNED_STAFF':'IPD_Mobile'})
        self.environment.start();self.addCleanup(self.environment.stop)
        self.body={'eventId':'evt_'+'a'*32,'orderNumber':'I-SYNTHETIC',
                   'sourceCapturedAt':'2026-10-20T08:00:00.000Z','sourceEvent':'first_check_allocate_clicked',
                   'medicineRows':[{'rowId':'1','code':'CODE','sourceChecked':False},{'rowId':'2','code':'CODE','sourceChecked':False}]}

    def enqueue(self,body=None):
        return auto.enqueue(self.root,body or self.body,{'IPD_Mobile':{}},NOW)

    def cloud(self,path,secret,package=None):
        self.assertEqual(secret,SECRET)
        return {'package':{**package,'validUntil':'2026-10-20T17:00:00Z'}}

    def test_durable_publish_and_repeated_clicks_do_not_duplicate(self):
        first=self.enqueue()
        self.assertEqual(first['state'],'queued')
        repeat=self.enqueue({**self.body,'eventId':'evt_'+'b'*32})
        self.assertEqual(repeat['eventId'],first['eventId'])
        auto.process(self.root,self.cloud,NOW)
        self.assertEqual(auto.status(self.root,self.body['eventId'])['state'],'published')
        record=json.loads((self.root/'published'/first['packageId']/'1.json').read_text())
        self.assertEqual(len(record['input']['medicineRows']),2)
        self.assertTrue(record['confirmed'])
        self.assertEqual(self.enqueue()['revision'],1)

    def test_concurrent_events_for_same_order_share_one_revision(self):
        bodies=[{**self.body,'eventId':'evt_'+format(index,'032x')} for index in range(10)]
        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
            results=list(pool.map(self.enqueue,bodies))
        self.assertEqual(len({row['eventId'] for row in results}),1)

    def test_changed_rows_advance_revision_and_expired_queue_holds(self):
        first=self.enqueue()
        changed={**self.body,'eventId':'evt_'+'b'*32,'medicineRows':[{'rowId':'1','code':'CHANGED','sourceChecked':False}]}
        self.assertEqual(self.enqueue(changed)['revision'],2)
        auto.process(self.root,self.cloud,NOW+300001)
        self.assertEqual(auto.status(self.root,first['eventId'])['state'],'hold')

    def test_missing_secret_or_network_failure_never_reports_published(self):
        self.enqueue()
        with patch.dict(os.environ,{'BRIDGE_SECRET':''}):
            auto.process(self.root,self.cloud,NOW)
        self.assertIn('BRIDGE_SECRET',auto.status(self.root,self.body['eventId'])['message'])
        def failed(*args):raise OSError('offline')
        auto.process(self.root,failed,NOW)
        self.assertEqual(auto.status(self.root,self.body['eventId'])['state'],'queued')
        auto.process(self.root,self.cloud,NOW+1000)
        self.assertEqual(auto.status(self.root,self.body['eventId'])['state'],'published')

    def test_lost_put_response_recovers_only_exact_cloud_content(self):
        result=self.enqueue()
        event=json.loads((self.root/'events'/(self.body['eventId']+'.json')).read_text())
        def recovered(path,secret,package=None):
            if package:raise auto.AutoError(409,'already published')
            return {'package':{**event['package'],'validUntil':'2026-10-20T17:00:00Z'},'assignedStaffIds':['IPD_Mobile']}
        auto.process(self.root,recovered,NOW)
        self.assertEqual(auto.status(self.root,result['eventId'])['state'],'published')

    def test_validation_rejects_extra_fields_changed_event_and_removed_staff(self):
        for changed in [{**self.body,'patientName':'PRIVATE'},{**self.body,'sourceEvent':'dispensed'},
                        {**self.body,'medicineRows':[{'rowId':'1','code':'CODE','sourceChecked':True}]}]:
            with self.assertRaises(auto.AutoError):self.enqueue(changed)
        self.enqueue()
        with self.assertRaises(auto.AutoError):self.enqueue({**self.body,'orderNumber':'I-OTHER'})
        auto.process(self.root,self.cloud,NOW,usernames={})
        self.assertEqual(auto.status(self.root,self.body['eventId'])['state'],'hold')

    def test_conflicting_remote_package_is_held(self):
        self.enqueue()
        def conflict(path,secret,package=None):
            if package:raise auto.AutoError(409,'already published')
            return {'package':{'schemaVersion':1},'assignedStaffIds':['other']}
        auto.process(self.root,conflict,NOW)
        self.assertEqual(auto.status(self.root,self.body['eventId'])['state'],'hold')

    def test_http_queue_trust_validation_and_status(self):
        import bkn_ks_server as app
        with patch.object(app,'MOBILE_AUTO_DIR',self.root), patch.object(app,'_load_users',return_value={'IPD_Mobile':{}}), \
             patch.object(auto,'start'), patch.object(app,'_log_untrusted_write'), patch.object(auto.time,'time',return_value=NOW/1000):
            server=app._QuietHTTPServer(('127.0.0.1',0),app.Handler)
            thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
            base='http://127.0.0.1:'+str(server.server_address[1])+'/api/mobile-preparation/auto'
            try:
                def send(body,origin=None):
                    headers={'Content-Type':'application/json'}
                    if origin:headers['Origin']=origin
                    return urllib.request.urlopen(urllib.request.Request(base,data=json.dumps(body).encode(),headers=headers),timeout=5)
                with send(self.body) as response:
                    self.assertEqual(response.status,202)
                    result=json.load(response)
                with urllib.request.urlopen(base+'/'+result['eventId'],timeout=5) as response:
                    self.assertEqual(json.load(response)['state'],'queued')
                with self.assertRaises(urllib.error.HTTPError) as invalid:
                    send({**self.body,'patientName':'PRIVATE'})
                self.assertEqual(invalid.exception.code,400)
                with self.assertRaises(urllib.error.HTTPError) as denied:
                    send(self.body,'https://untrusted.example')
                self.assertEqual(denied.exception.code,401)
            finally:
                server.shutdown();server.server_close();thread.join(timeout=3)


if __name__=='__main__':unittest.main()
