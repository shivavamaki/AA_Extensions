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

if __name__=='__main__':unittest.main()
