"""Exercise the shared ledger sign-off store using synthetic records only."""
import concurrent.futures
import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

import inventory_control as inventory


CATALOG = {'TEST': {'name': 'Synthetic medicine'}}
ITEM = 'a' * 24
ORDER = 'I2612200001'


def writer(path, state):
    Path(path).write_text(json.dumps(state), encoding='utf-8')


def movement(ident='b' * 24, **changes):
    return dict({'id': ident, 'itemMasterUid': ITEM, 'drugCode': 'TEST', 'orderNumber': ORDER,
                 'recordedAt': '2026-12-19T17:00:00.000Z', 'quantity': -1,
                 'movementType': 'INVENTORIES.STOCKDISPENSE'}, **changes)


class InventoryControlTests(unittest.TestCase):
    def test_shared_sign_off_is_idempotent_and_rejects_conflicting_staff(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / 'records.json'
            inventory.link(path, {'drugCode': 'TEST', 'itemMasterUid': ITEM}, CATALOG, writer)
            body = {'staffName': 'Synthetic Technician', 'orderNumber': ORDER, 'lines': [movement()]}
            with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
                records = list(pool.map(lambda _: inventory.sign(path, body, writer), range(8)))
            self.assertTrue(all(record == records[0] for record in records))
            with self.assertRaises(inventory.Conflict):
                inventory.sign(path, dict(body, staffName='Other Technician', lines=[movement('c' * 24), movement()]), writer)
            state = inventory.read(path, {'from': '2026-12-20', 'to': '2026-12-20'})
            self.assertEqual(len(state['assignments']), 1)
            self.assertEqual(state['assignments']['b' * 24]['staffName'], 'Synthetic Technician')
            self.assertEqual(inventory.read(path, {'from': '2026-12-19', 'to': '2026-12-19'})['assignments'], {})

    def test_return_and_unlinked_drug_cannot_be_signed(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / 'records.json'
            body = {'staffName': 'Synthetic Technician', 'orderNumber': ORDER, 'lines': [movement()]}
            with self.assertRaises(inventory.Conflict):
                inventory.sign(path, body, writer)
            inventory.link(path, {'drugCode': 'TEST', 'itemMasterUid': ITEM}, CATALOG, writer)
            with self.assertRaises(ValueError):
                inventory.sign(path, dict(body, lines=[movement(movementType='COMMON.DISPENSERETURN', quantity=1)]), writer)
            with self.assertRaises(ValueError):
                inventory.sign(path, dict(body, lines=[movement(orderNumber='I2612200002')]), writer)
            self.assertEqual(inventory.read(path, {'from': '2026-12-20', 'to': '2026-12-20'})['assignments'], {})

    def test_technician_id_and_history_use_sign_off_date(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / 'records.json'
            inventory.link(path, {'drugCode': 'TEST', 'itemMasterUid': ITEM}, CATALOG, writer)
            body = {'staffName': '001234', 'orderNumber': ORDER, 'lines': [
                movement(drugName='Synthetic medicine', unit='tab', batchId='BATCH-TEST', reference='STD-TEST'),
                movement('c' * 24),
            ]}
            now = datetime(2026, 12, 20, 18, tzinfo=timezone.utc)  # 21 Dec in Bangkok
            result = inventory.sign(path, body, writer, now)
            self.assertEqual(len(result['assignments']), 2)
            self.assertEqual(result['assignments']['b' * 24]['staffId'], '001234')
            self.assertEqual(result['assignments']['b' * 24]['batchId'], 'BATCH-TEST')
            self.assertEqual(inventory.read(path, {'from': '2026-12-20', 'to': '2026-12-20'})['assignments'], result['assignments'])
            self.assertEqual(inventory.read(path, {'from': '2026-12-20', 'to': '2026-12-20'}, date_field='signedAt')['assignments'], {})
            self.assertEqual(inventory.read(path, {'from': '2026-12-21', 'to': '2026-12-21'}, date_field='signedAt')['assignments'], result['assignments'])
            self.assertEqual(inventory.sign(path, body, writer, now), result)
            with self.assertRaises(ValueError):
                inventory.sign(path, dict(body, staffName='01234'), writer, now)

    def test_store_signoffs_are_distinct_and_old_records_remain_ipd(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / 'records.json'
            inventory.link(path, {'drugCode': 'TEST', 'itemMasterUid': ITEM}, CATALOG, writer)
            staff = {'staffName': '123456', 'orderNumber': ORDER}
            ipd = movement(storeCode='48PH4', storeUid=inventory.STORE_UID)
            opd = movement('c' * 24, storeCode='48PHO', storeUid='d' * 24)
            with self.assertRaises(ValueError):
                inventory.sign(path, dict(staff, lines=[ipd, opd]), writer, require_store=True)
            inventory.sign(path, dict(staff, lines=[ipd]), writer, require_store=True)
            inventory.sign(path, dict(staff, lines=[opd]), writer, require_store=True)
            result = inventory.read(path, {'from': '2026-12-20', 'to': '2026-12-20'})
            self.assertTrue(result['storeSelection'])
            self.assertEqual({row['storeCode'] for row in result['assignments'].values()}, {'48PH4', '48PHO'})
            with self.assertRaises(ValueError):
                inventory.sign(path, dict(staff, lines=[movement('e' * 24)]), writer, require_store=True)

    def test_orderless_manufacturing_and_transfer_movements(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / 'records.json'
            inventory.link(path, {'drugCode': 'TEST', 'itemMasterUid': ITEM}, CATALOG, writer)
            for ident, kind in [('b' * 24, 'INVENTORIES.MANUFACTURING'), ('c' * 24, 'INVENTORIES.TRANSFERIN')]:
                line = movement(ident, orderNumber='', movementType=kind, quantity=5, storeCode='48PH4', storeUid=inventory.STORE_UID, reference='TEST-REFERENCE')
                body = {'staffName': '123456', 'orderNumber': '', 'lines': [line]}
                result = inventory.sign(path, body, writer, require_store=True, allow_movements=True)
                self.assertEqual(result['assignments'][ident]['orderNumber'], '')
                self.assertEqual(result['assignments'][ident]['quantity'], 5)
            self.assertEqual(len(inventory.read(path, {'from': '2026-12-20', 'to': '2026-12-20'})['assignments']), 2)

    def test_http_link_read_sign_routes(self):
        import bkn_ks_server as app
        with tempfile.TemporaryDirectory() as temporary, \
                patch.object(app, 'INVENTORY_CONTROL_FILE', Path(temporary) / 'records.json'), \
                patch.object(app, 'load_rx', return_value=CATALOG), \
                patch.object(app, '_record_workstation'), patch.object(app, '_FETCH_SUMMARY'), \
                patch.object(app, '_log_untrusted_write'):
            server = app.ThreadingHTTPServer(('127.0.0.1', 0), app.Handler)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            url = 'http://127.0.0.1:%d/api/inventory-control' % server.server_port

            def post(body, origin='chrome-extension://synthetic'):
                req = urllib.request.Request(url, data=json.dumps(body).encode('utf-8'),
                                             headers={'Content-Type': 'application/json', 'Origin': origin})
                with urllib.request.urlopen(req) as response:
                    self.assertEqual(response.headers['Cache-Control'], 'no-store')
                    return json.load(response)

            try:
                query = {'action': 'read', 'from': '2026-12-20', 'to': '2026-12-20'}
                with self.assertRaises(urllib.error.HTTPError) as denied:
                    post(query, 'https://example.test')
                self.assertEqual(denied.exception.code, 401)
                self.assertEqual(post(query)['mappings'], {})
                self.assertEqual(post({'action': 'link', 'drugCode': 'TEST', 'itemMasterUid': ITEM})['mappings']['TEST'], ITEM)
                body = {'action': 'sign', 'staffName': 'Synthetic Technician', 'orderNumber': ORDER, 'lines': [movement()]}
                result = post(body)
                self.assertEqual(result, post(body))
                self.assertEqual(post(query)['assignments'], result['assignments'])
                self.assertEqual(post({'action': 'history', 'from': app._bangkok_today(), 'to': app._bangkok_today()})['assignments'], result['assignments'])
                with self.assertRaises(urllib.error.HTTPError) as conflict:
                    post(dict(body, staffName='Other Technician'))
                self.assertEqual(conflict.exception.code, 409)
            finally:
                server.shutdown()
                server.server_close()


if __name__ == '__main__':
    unittest.main()
