"""Exercise real HTTP routing with fake ArcusAir, no live patient data."""
import copy
import json
import tempfile
import threading
import unittest
import urllib.request
from pathlib import Path
from http.server import ThreadingHTTPServer
from unittest.mock import patch
import bkn_ks_server as app
import test_iv_atb_scan as fixtures

class ScanHttpTests(unittest.TestCase):
    def test_preview_paginates_and_selected_import_rechecks_stopped_orders(self):
        fixture=fixtures.ScanTests();fixture.setUp()
        ctx=dict(patientuid='a'*24,patientvisituid='b'*24,incusToken='private-test-token',loginuid='synthetic',roleuid='synthetic',organisationuid='synthetic',parentorguid='synthetic',departmentuid='synthetic')
        body={'ctx':ctx,'patient':fixture.patient}
        pages=[{'orderitems':[fixture.item]*30},{'orderitems':[]}]
        with tempfile.TemporaryDirectory() as folder, patch.object(app.Handler,'_is_trusted_extension',return_value=True), patch.object(app,'IV_WORKLIST_DIR',Path(folder)/'iv-worklist'), patch.object(app,'_bangkok_today',return_value='2026-10-15'), patch.object(app.iv_worklist,'_load_prep_db',return_value={'by_code':{'TEST':fixture.preset},'by_name':[]}), patch.object(app,'_arcus_post_json',side_effect=pages) as fetch:
            server=ThreadingHTTPServer(('127.0.0.1',0),app.Handler)
            worker=threading.Thread(target=server.serve_forever,daemon=True);worker.start()
            def post(value, route="scan-patient"):
                req=urllib.request.Request(f'http://127.0.0.1:{server.server_port}/api/iv-worklist/{route}',data=json.dumps(value).encode(),headers={'Content-Type':'application/json'},method='POST')
                with urllib.request.urlopen(req,timeout=5) as response:return json.load(response)
            try:
                with patch.object(app,'_arcus_post_json',return_value={'patientvisits':[]}) as roster_fetch:
                    roster=post({'ctx':ctx,'page':2},'scan-roster')
                    self.assertEqual(roster,{'patients':[],'hasMore':False})
                    self.assertEqual(roster_fetch.call_args.args[2]['page'],2)
                    self.assertFalse(roster_fetch.call_args.args[2]['includefinaldischarge'])
                result=post(body)
                self.assertEqual(len(result['orders']),1)
                self.assertEqual(fetch.call_args_list[1].args[2]['pagenumber'],2)
                self.assertFalse((Path(folder)/'iv-worklist'/'2026-10-15.json').exists())
                self.assertFalse(result['cached'])
                again=post(body)
                self.assertTrue(again['cached'])
                self.assertEqual(fetch.call_count,2)  # No order API calls on cached scans.
                self.assertNotIn('private-test-token', next((Path(folder)/'iv-atb-scans').glob('*.json')).read_text())
                fetch.side_effect=None;fetch.return_value={'orderitems':[]}
                fresh=post(dict(body,force=True))
                self.assertFalse(fresh['cached'])
                self.assertEqual(fresh['orders'],[])
                self.assertTrue(post(body)['cached'])  # Empty successful scans are cached too.
                self.assertEqual(fetch.call_count,3)
                stopped=copy.deepcopy(fixture.item);stopped['patientorderitems']['isactive']=False
                fetch.side_effect=None;fetch.return_value={'orderitems':[stopped]}
                result=post(dict(body,apply=True,selected=['d'*24],user='Demo staff',date='2026-10-15'))
                self.assertEqual(result['importedDoses'],0)
                self.assertEqual(app.iv_worklist.load_day(Path(folder),'2026-10-15'),[])
            finally:
                server.shutdown();server.server_close();worker.join()

    def test_monitor_forces_fresh_orders_and_only_saves_alerts(self):
        fixture=fixtures.ScanTests();fixture.setUp()
        ctx=dict(patientuid='a'*24,patientvisituid='b'*24,incusToken='synthetic',loginuid='synthetic',roleuid='synthetic',organisationuid='synthetic',parentorguid='synthetic',departmentuid='synthetic')
        changed=copy.deepcopy(fixture.item)
        changed['patientorderitems']['overridefreqtimings']=[]
        changed['patientorderitems']['frequencyuid'][0]['timings'][0]='1970-01-19T18:00:00Z'
        with tempfile.TemporaryDirectory() as folder, patch.object(app.Handler,'_is_trusted_extension',return_value=True), patch.object(app,'IV_WORKLIST_DIR',Path(folder)/'iv-worklist'), patch.object(app,'_bangkok_today',return_value='2026-10-15'), patch.object(app.iv_worklist,'_load_prep_db',return_value={'by_code':{'TEST':fixture.preset},'by_name':[]}), patch.object(app,'_arcus_post_json',return_value={'orderitems':[changed]}) as fetch, patch.object(app,'_record_request'):
            original=fixture.run_order()[0]['rows']
            for index,row in enumerate(original):row['id']=f'IV-20261015-{index+1:04d}'
            app.iv_worklist.save_day(Path(folder),'2026-10-15',original,app._atomic_write_json)
            server=ThreadingHTTPServer(('127.0.0.1',0),app.Handler)
            worker=threading.Thread(target=server.serve_forever,daemon=True);worker.start()
            def request(body,method='POST',suffix='scan-patient'):
                req=urllib.request.Request(f'http://127.0.0.1:{server.server_port}/api/iv-worklist/{suffix}',data=json.dumps(body).encode(),headers={'Content-Type':'application/json'},method=method)
                with urllib.request.urlopen(req,timeout=5) as response:return json.load(response)
            try:
                body=dict(ctx=ctx,patient=fixture.patient,monitor=True)
                self.assertEqual(request(body)['alerts'],1)
                self.assertEqual(request(body)['alerts'],0)
                self.assertEqual(fetch.call_count,2)
                # A missing list projection must read saved order detail.
                del changed['patientorderitems']['overridefreqtimings']
                def source(url, context, query, **kwargs):
                    if url.endswith('/getpatientorderitem'):
                        return {'patientorderitem':dict(_id='d'*24,overridefreqtimings=[{'timing':'2019-01-19T07:00:00Z'}])}
                    return {'orderitems':[changed]}
                fetch.side_effect=source
                self.assertEqual(request(body)['alerts'],1)
                self.assertTrue(any(call.args[0].endswith('/getpatientorderitem') for call in fetch.call_args_list))
                rows=app.iv_worklist.load_day(Path(folder),'2026-10-15')
                self.assertEqual(len(rows),4)
                self.assertEqual([r['slot'] for r in rows],[r['slot'] for r in original])
                anchor=next(row for row in rows if row.get('orderAlerts'))
                event=anchor['orderAlerts'][0]
                response=request(dict(action='acknowledge-order-alert',alertId=event['id'],user='Staff',date='2026-10-15'),'PUT',anchor['id'])
                self.assertEqual(response['orderAlerts'][0]['acknowledgedBy'],'Staff')
                notice_key=anchor['id']+':overdue:synthetic'
                response=request(dict(action='acknowledge-queue-notice',noticeKey=notice_key,label='Dose overdue',user='Staff',date='2026-10-15'),'PUT',anchor['id'])
                self.assertEqual(response['queueAlertAcknowledgements'][notice_key]['acknowledgedBy'],'Staff')
                fetch.side_effect=RuntimeError('Synthetic unavailable session')
                with self.assertRaises(urllib.error.HTTPError) as caught:request(body)
                self.assertEqual(caught.exception.code,502)
                self.assertEqual(len(app.iv_worklist.load_day(Path(folder),'2026-10-15')),4)
            finally:
                server.shutdown();server.server_close();worker.join()

if __name__=='__main__':unittest.main()
