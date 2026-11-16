import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('workstation_review', Path(__file__).parents[1] / 'workstation_review.py')
review = importlib.util.module_from_spec(spec)
spec.loader.exec_module(review)
NOW = 1792483200000  # 2026-10-20 08:00 UTC


class ReviewTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.package = dict(packageId='pkg_'+'a'*32, revision=1, orderNumber='I-SYNTHETIC',
                            sourceCapturedAt='2026-10-20T08:00:00.1234567Z', assignedStaffIds=['staff'],
                            medicineRows=[dict(rowId='1', code='<script>unsafe</script>', sourceChecked=False)])
        self.published = {**self.package, 'sourceCapturedAt':'2026-10-20T08:00:00.123Z', 'validUntil':'2026-10-20T17:00:00Z'}
        self.receipt = dict(id='sub_'+'b'*32, package_id=self.package['packageId'], revision=1,
                            staff_id='staff', received_at=NOW+1000)

    def save(self):
        review.save_publication(self.root/'published', self.package, self.published)

    def test_matching_receipt_and_timestamp_normalization(self):
        self.save()
        status, package = review.assess(self.receipt, self.root/'published', NOW+2000)
        self.assertTrue(status.startswith('Snapshot matches'))
        self.assertEqual(package['orderNumber'],'I-SYNTHETIC')

    def test_missing_or_unconfirmed_publication_is_held(self):
        self.assertTrue(review.assess(self.receipt,self.root/'published',NOW)[0].startswith('HOLD'))
        review.save_publication(self.root/'published',self.package)
        self.assertIn('not confirmed',review.assess(self.receipt,self.root/'published',NOW)[0])

    def test_stale_revision_unassigned_staff_and_expiry_are_held(self):
        self.save()
        self.assertIn('not assigned',review.assess({**self.receipt,'staff_id':'other'},self.root/'published',NOW)[0])
        self.assertIn('expired',review.assess(self.receipt,self.root/'published',NOW+86400000)[0])
        review.save_publication(self.root/'published',{**self.package,'revision':2})
        self.assertIn('newer local revision',review.assess(self.receipt,self.root/'published',NOW)[0])

    def test_conflicting_revision_does_not_overwrite_saved_source(self):
        self.save()
        with self.assertRaises(RuntimeError):
            review.save_publication(self.root/'published',{**self.package,'orderNumber':'I-OTHER'})

    def test_report_escapes_codes_and_never_changes_receipts(self):
        self.save()
        inbox=self.root/'inbox';inbox.mkdir()
        target=inbox/(self.receipt['id']+'.json')
        original=json.dumps(self.receipt);target.write_text(original)
        report=review.generate(self.root,NOW+2000).read_text(encoding='utf-8')
        self.assertIn('&lt;script&gt;unsafe&lt;/script&gt;',report)
        self.assertNotIn('<script>',report)
        self.assertEqual(target.read_text(),original)

    def test_unknown_package_path_and_malformed_receipt_fail_closed(self):
        self.assertIn('invalid',review.assess({**self.receipt,'package_id':'../outside'},self.root/'published',NOW)[0])
        inbox=self.root/'inbox';inbox.mkdir()
        (inbox/(self.receipt['id']+'.json')).write_text('broken')
        self.assertIn('HOLD: unreadable receipt',review.generate(self.root,NOW).read_text())


if __name__ == '__main__':
    unittest.main()
