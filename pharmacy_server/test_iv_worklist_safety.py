"""IV queue safety regressions; all storage lives in TemporaryDirectory."""
import copy
import json
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path
import iv_worklist as iv


class WorklistSafetyTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="iv-safety-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.date = "2026-10-19"
        now = datetime.now(iv.TZ_BKK)
        self.row = dict(id="IV-20261019-0001", date=self.date, status="checked",
            preparedBy="Preparer", checkedBy="Checker", checkedAt=now.isoformat(),
            preparedAt=now.isoformat(), expiresAt=(now+timedelta(hours=4)).isoformat(),
            drug=dict(had=True, stabilityHours=4), auditLog=[])
        self.save()

    @staticmethod
    def write(path, value):
        path.write_text(json.dumps(value), encoding="utf-8")

    def save(self):
        iv.save_day(self.root, self.date, [copy.deepcopy(self.row)], self.write)

    def transition(self, to, **kwargs):
        return iv.apply_transition(self.root, self.row["id"], to, "Actor", self.write,
                                   date_str=self.date, **kwargs)

    def patch(self, **fields):
        return iv.patch_fields(self.root, self.row["id"], fields, self.write, self.date, actor="Editor")

    def test_expired_or_unknown_expiry_cannot_send(self):
        for expiry in ("2000-01-01T00:00:00+07:00", None, "invalid"):
            self.row["expiresAt"] = expiry
            self.save()
            self.assertTrue(self.transition("sent")[1])
            self.assertEqual(iv.load_day(self.root, self.date)[0]["status"], "checked")

    def test_valid_checked_dose_can_send(self):
        row, error = self.transition("sent")
        self.assertFalse(error)
        self.assertEqual(row["status"], "sent")

    def test_signer_correction_cannot_erase_or_duplicate_check(self):
        for field, value in (("checkedBy", "Preparer"), ("checkedBy", ""),
                             ("preparedBy", "Checker"), ("preparedBy", "")):
            self.assertTrue(self.patch(**{field: value})[1])
        self.assertEqual(iv.load_day(self.root, self.date)[0]["checkedBy"], "Checker")

    def test_replayed_check_does_not_change_signers_or_timestamps(self):
        row, error = self.transition("checked", checked_by="Preparer", prepared_by="New")
        self.assertFalse(error)
        self.assertEqual(row, self.row)

    def test_legacy_same_signer_cannot_send(self):
        self.row["checkedBy"] = "Preparer"
        self.save()
        self.assertTrue(self.transition("sent")[1])

    def test_send_cannot_replace_preparer(self):
        self.assertTrue(self.transition("sent", prepared_by="New")[1])

    def test_preparing_had_needs_second_check(self):
        self.row["status"] = "preparing"
        self.save()
        self.assertTrue(self.transition("sent")[1])

    def test_valid_corrections_are_audited(self):
        row, error = self.patch(checkedBy="Other checker", note="Reviewed")
        self.assertFalse(error)
        audit = row["auditLog"][-1]
        self.assertEqual(audit["user"], "Editor")
        self.assertEqual(audit["changes"]["checkedBy"], {"from":"Checker", "to":"Other checker"})

    def test_mix_time_is_server_computed_and_preserved_on_preparing(self):
        self.row.update(status="pending", checkedAt=None, preparedAt=None, expiresAt=None)
        self.save()
        stamp = datetime.now(iv.TZ_BKK).isoformat()
        row, error = self.patch(preparedAt=stamp, expiresAt="2099-01-01T00:00:00Z")
        self.assertFalse(error)
        self.assertEqual(row["expiresAt"], iv.compute_expiry(stamp,4))
        row, error = self.transition("preparing")
        self.assertFalse(error)
        self.assertEqual(row["preparedAt"], stamp)
        self.assertEqual(row["expiresAt"], iv.compute_expiry(stamp,4))

    def test_invalid_mix_does_not_write(self):
        self.assertTrue(self.patch(preparedAt="bad timestamp")[1])
        self.assertTrue(self.patch(preparedAt=None)[1])
        self.assertEqual(iv.load_day(self.root,self.date)[0]["preparedAt"],self.row["preparedAt"])


class WorklistSafetyHttpTests(unittest.TestCase):
    def test_http_refuses_expiry_and_signer_bypass_and_audits_correction(self):
        import threading
        import urllib.request
        import urllib.error
        from http.server import ThreadingHTTPServer
        from unittest.mock import patch
        import bkn_ks_server as app
        fixture = WorklistSafetyTests()
        fixture.setUp()
        try:
            with patch.object(app.Handler, '_is_trusted_extension', return_value=True), patch.object(app, 'IV_WORKLIST_DIR', fixture.root/'iv-worklist'), patch.object(app, '_record_request'):
                server = ThreadingHTTPServer(('127.0.0.1', 0), app.Handler)
                worker = threading.Thread(target=server.serve_forever, daemon=True)
                worker.start()
                def put(body):
                    request = urllib.request.Request(
                        f'http://127.0.0.1:{server.server_port}/api/iv-worklist/{fixture.row["id"]}',
                        data=json.dumps(dict(date=fixture.date, user='Editor', **body)).encode(),
                        headers={'Content-Type':'application/json'}, method='PUT')
                    try:
                        with urllib.request.urlopen(request, timeout=5) as response:
                            return response.status, json.load(response)
                    except urllib.error.HTTPError as response:
                        return response.code, json.load(response)
                try:
                    self.assertEqual(put({'fields':{'checkedBy':'Preparer'}})[0],409)
                    status, row = put({'fields':{'checkedBy':'Other checker'}})
                    self.assertEqual(status,200)
                    self.assertEqual(row['auditLog'][-1]['user'],'Editor')
                    fixture.row['expiresAt']='2000-01-01T00:00:00+07:00'
                    fixture.save()
                    self.assertEqual(put({'status':'sent'})[0],409)
                finally:
                    server.shutdown()
                    server.server_close()
                    worker.join(timeout=5)
        finally:
            fixture.doCleanups()


if __name__ == "__main__":
    unittest.main()
