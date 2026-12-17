"""Synthetic regression coverage for concurrent home-med regimens."""
import unittest
from unittest.mock import patch
import bkn_ks_server as app

class HomeMedRegimens(unittest.TestCase):
    def item(self, **changes):
        poi = dict(orderitemname='Example medicine', chargecode='510001', dosage=1,
                   instructionuid={'valuedescription':'Take'},
                   frequencyuid={'name':'Morning'}, quantity=10,
                   statusuid={'valuedescription':'Dispensed'})
        poi.update(changes)
        return {'patientorderitems':poi}

    def report(self, items, builder=app.build_home_med_from_arcus):
        with patch.object(app, '_load_freq_th_index', return_value={}), patch.object(app, '_load_extralabel_index', return_value={}):
            return builder({'orderitems':items})

    def build(self, items):
        return self.report(items)['meds']

    def test_distinct_regimens_survive_both_sheet_builders(self):
        for delta in [dict(dosage=2), dict(frequencyuid={'name':'Evening'}),
                      dict(routeuid={'valuedescription':'Oral'}),
                      dict(administrationinstruction='After food'), dict(comments='For five days')]:
            with self.subTest(delta=delta):
                rows=self.build([self.item(),self.item(**delta)])
                self.assertEqual(len(rows),2)
                self.assertNotEqual(rows[0]['sourceRowKey'],rows[1]['sourceRowKey'])

    def test_exact_duplicate_collapses(self):
        self.assertEqual(len(self.build([self.item(),self.item()])),1)

    def test_cancelled_and_nonmedicine_excluded(self):
        rows=self.build([self.item(),self.item(statusuid={'valuedescription':'Cancelled'}),self.item(chargecode='SUPPLY')])
        self.assertEqual(len(rows),1)

    def test_shared_nonformulary_code_different_drugs_preserved(self):
        rows=self.build([self.item(chargecode='011001',orderitemuid={'ordercatuid':{'name':'MEDICINE'}}),self.item(chargecode='011001',orderitemname='Other medicine',orderitemuid={'ordercatuid':{'name':'MEDICINE'}})])
        self.assertEqual(len(rows),2)

    def test_opd_order_reference_comes_from_active_medicine_rows(self):
        items = [
            dict(self.item(), ordernumber=' o2612150003 '),
            dict(self.item(quantity=20), ordernumber='O2612150003'),
            dict(self.item(statusuid={'valuedescription': 'Cancelled'}), ordernumber='O2612150004'),
            dict(self.item(chargecode='SUPPLY'), ordernumber='E2612150005'),
        ]
        report = self.report(items, app.build_home_med_from_opd)
        self.assertEqual(report['arcusOrderNumber'], 'O2612150003')
        self.assertEqual(len(report['meds']), 2)
        self.assertNotIn('arcusOrderNumber', self.report(items))

    def test_opd_order_reference_omits_mixed_missing_and_truncated_orders(self):
        item = dict(self.item(), ordernumber='O2612150003')
        ambiguous = [
            [item, dict(item, ordernumber='O2612150004')],
            [item, self.item()],
            [dict(item, ordernumber='I2612150003')],
            [item] * app.ARCUS_OPD_ORDER_PAGE_SIZE,
        ]
        for items in ambiguous:
            with self.subTest(size=len(items), last_order=items[-1].get('ordernumber')):
                report = self.report(items, app.build_home_med_from_opd)
                self.assertTrue(report['meds'])
                self.assertNotIn('arcusOrderNumber', report)

if __name__ == '__main__': unittest.main()
