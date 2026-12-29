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
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(state), encoding='utf-8')


def movement(ident='b' * 24, **changes):
    return dict({'id': ident, 'itemMasterUid': ITEM, 'drugCode': 'TEST', 'orderNumber': ORDER,
                 'recordedAt': '2026-12-19T17:00:00.000Z', 'quantity': -1,
                 'movementType': 'INVENTORIES.STOCKDISPENSE'}, **changes)


def balance_body(**changes):
    return dict({'snapshotId': '12345678-1234-4321-9234-123456789abc', 'balanceDate': '2026-12-20',
                 'storeCode': '48PH4', 'storeUid': inventory.STORE_UID, 'checkedBy': '001234',
                 'lines': [{'drugCode': 'TEST', 'itemMasterUid': ITEM, 'drugName': 'Synthetic medicine', 'unit': 'tab',
                            'closingStock': 0, 'countedQuantity': 0, 'confirmed': True,
                            'fetchedAt': '2026-12-20T03:00:00Z', 'confirmedAt': '2026-12-20T03:01:00Z'}]}, **changes)


class InventoryControlTests(unittest.TestCase):
    def test_ledger_refresh_replaces_only_overlap_and_preserves_source_rows(self):
        with tempfile.TemporaryDirectory() as temporary:
            links = Path(temporary) / 'records.json'
            inventory.link(links, {'drugCode': 'TEST', 'itemMasterUid': ITEM}, CATALOG, writer)
            scope = {'drugCode': 'TEST', 'itemMasterUid': ITEM, 'storeCode': '48PH4',
                     'storeUid': inventory.STORE_UID, 'from': '2026-12-20', 'to': '2026-12-20'}

            def plan(hour, **options):
                return inventory.ledger_sync(links, dict(scope, **options),
                                             now=datetime(2026, 12, 20, hour, tzinfo=timezone.utc))

            def save(request, rows):
                body = dict(scope, **request, batches=[{'window': request['windows'][0], 'rows': rows}])
                return inventory.ledger_sync(links, body, writer, now=datetime(2026, 12, 20, 17, tzinfo=timezone.utc))

            def row(ident, time, stock):
                return movement(ident * 24, storeUid=inventory.STORE_UID, storeCode='48PH4',
                                recordedAt='2026-12-20T' + time + 'Z', stockInHand=stock,
                                batchStockUid='f' * 24, transactionRefItemUid='', orderNumbers=[ORDER],
                                batchId='', reference='', movementLabel='Stock dispense', patientmrn='PRIVATE')

            first = plan(10)
            self.assertEqual(first['windows'][0]['since'], '2026-12-19T17:00:00Z')
            old, recent = row('b', '08:00:00', 9), row('c', '09:56:00', 8)
            save(first, [old, recent])
            second = plan(11)
            self.assertEqual(second['windows'][0]['since'], '2026-12-20T09:55:00Z')
            new = row('d', '10:30:00', None)
            result = save(second, [dict(recent, stockInHand=None), new, new])
            self.assertEqual([r['stockInHand'] for r in result['rows']], [9, 8, 7, 6])
            self.assertNotIn('patientmrn', result['rows'][0])
            with self.assertRaises(inventory.Conflict):
                save(second, [])
            self.assertEqual(plan(12, storeCode='48PHO', storeUid='e' * 24)['revision'], 0)
            self.assertEqual(plan(12, full=True)['windows'], first['windows'])
            self.assertEqual(plan(17, to='2026-12-21')['windows'][0]['to'], '2026-12-21')
            with self.assertRaises(ValueError):
                save(plan(12), [old])
            self.assertEqual(plan(12)['revision'], 2)

    def test_empty_ledger_advances_checkpoint_and_closes_at_bangkok_midnight(self):
        with tempfile.TemporaryDirectory() as temporary:
            links = Path(temporary) / 'records.json'
            inventory.link(links, {'drugCode': 'TEST', 'itemMasterUid': ITEM}, CATALOG, writer)
            scope = {'drugCode': 'TEST', 'itemMasterUid': ITEM, 'storeCode': '48PH4',
                     'storeUid': inventory.STORE_UID, 'from': '2026-12-20', 'to': '2026-12-20'}
            for hour in (16, 17):
                now = datetime(2026, 12, 20, hour, tzinfo=timezone.utc)
                plan = inventory.ledger_sync(links, scope, now=now)
                if hour == 17:
                    self.assertEqual(plan['windows'][0]['since'], '2026-12-20T15:55:00Z')
                saved = inventory.ledger_sync(links, dict(scope, **plan, batches=[{'window': plan['windows'][0], 'rows': []}]),
                                              writer, now=now)
            self.assertEqual(saved['syncedAt'], '2026-12-20T17:00:00Z')
            self.assertEqual(inventory.ledger_sync(links, scope, now=now), saved)

    def test_store_bins_are_store_specific_and_live_records_override_report_seed(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            links, seed, live = root / 'records.json', root / 'store-bins-reports.json', root / 'store-bins.json'
            writer(seed, {'stores': {'48PH4': {'TEST': {'bins': ['G-1'], 'source': 'RT_COMMON_917'}},
                                     '48PHO': {'TEST': {'bins': ['O-2'], 'source': 'RT_COMMON_917'}}}})
            inventory.link(links, {'drugCode': 'TEST', 'itemMasterUid': ITEM}, CATALOG, writer)
            self.assertEqual(inventory.read_store_bins(seed, live, {'storeCode': '48PH4'})['records']['TEST']['bins'], ['G-1'])
            body = {'storeCode': '48PH4', 'storeUid': inventory.STORE_UID,
                    'lines': [{'drugCode': 'TEST', 'itemMasterUid': ITEM, 'bins': ['G-3', 'G-3']}]}
            inventory.save_store_bins(live, links, body, writer)
            self.assertEqual(inventory.read_store_bins(seed, live, {'storeCode': '48PH4'})['records']['TEST']['bins'], ['G-3'])
            self.assertEqual(inventory.read_store_bins(seed, live, {'storeCode': '48PHO'})['records']['TEST']['bins'], ['O-2'])
            with self.assertRaises(inventory.Conflict):
                inventory.save_store_bins(live, links, dict(body, lines=[{'drugCode': 'TEST', 'itemMasterUid': 'c' * 24, 'bins': ['WRONG']}]), writer)
            inventory.save_store_bins(live, links, dict(body, lines=[{'drugCode': 'TEST', 'itemMasterUid': ITEM, 'bins': []}]), writer)
            self.assertEqual(inventory.read_store_bins(seed, live, {'storeCode': '48PH4', 'drugCodes': ['TEST']})['records']['TEST']['bins'], [])
            self.assertEqual(inventory.read_store_bins(seed, live, {'storeCode': '48PHF'})['records'], {})

    def test_balance_snapshot_is_immutable_and_approval_is_idempotent(self):
        with tempfile.TemporaryDirectory() as temporary:
            links = Path(temporary) / 'records.json'
            root = Path(temporary) / 'balance-snapshots'
            body = balance_body()
            now = datetime(2026, 12, 20, 3, 2, tzinfo=timezone.utc)
            staff = [{'name': 'Synthetic Pharmacist', 'role': 'Pharmacist'}, {'name': 'Assistant', 'role': 'Phar.Assist'}]
            with self.assertRaises(inventory.Conflict):
                inventory.submit_balance(root, links, body, writer, now)
            inventory.link(links, {'drugCode': 'TEST', 'itemMasterUid': ITEM}, CATALOG, writer)
            for change in ({'confirmed': False}, {'countedQuantity': None}, {'countedQuantity': -1}, {'closingStock': -1, 'countedQuantity': -1}):
                with self.assertRaises(ValueError):
                    inventory.submit_balance(root, links, dict(body, lines=[dict(body['lines'][0], **change)]), writer, now)
            with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
                submitted = list(pool.map(lambda _: inventory.submit_balance(root, links, body, writer, now), range(4)))
            self.assertTrue(all(record == submitted[0] for record in submitted))
            saved = submitted[0]['snapshot']
            self.assertEqual(saved['status'], 'pending')
            self.assertEqual(saved['lines'][0]['closingStock'], 0)
            query = {'from': '2026-12-20', 'to': '2026-12-20', 'status': 'pending'}
            self.assertEqual(inventory.balance_history(root, query)['snapshots'][0]['medicineCount'], 1)
            ref = {'snapshotId': body['snapshotId'], 'balanceDate': body['balanceDate']}
            with self.assertRaises(ValueError):
                inventory.approve_balance(root, dict(ref, pharmacistName='Assistant'), staff, writer, now)
            approved = inventory.approve_balance(root, dict(ref, pharmacistName='Synthetic Pharmacist'), staff, writer, now)['snapshot']
            self.assertEqual(approved['status'], 'approved')
            self.assertEqual(approved['lines'], saved['lines'])
            self.assertEqual(inventory.balance_snapshot(root, ref)['snapshot'], approved)
            self.assertEqual(inventory.submit_balance(root, links, body, writer, now)['snapshot'], approved)
            self.assertEqual(inventory.approve_balance(root, dict(ref, pharmacistName='Synthetic Pharmacist'), staff, writer, now)['snapshot'], approved)
            self.assertEqual(inventory.balance_history(root, query)['snapshots'], [])
            self.assertEqual(inventory.balance_history(root, dict(query, status='approved'))['snapshots'][0]['approvedBy'], 'Synthetic Pharmacist')
            with self.assertRaises(inventory.Conflict):
                inventory.submit_balance(root, links, dict(body, checkedBy='Other Technician'), writer, now)
            with self.assertRaises(inventory.Conflict):
                inventory.approve_balance(root, dict(ref, pharmacistName='Other Pharmacist'), staff, writer, now)

    def test_balance_snapshot_preserves_a_real_count_difference_for_pharmacist_review(self):
        with tempfile.TemporaryDirectory() as temporary:
            links = Path(temporary) / 'records.json'
            root = Path(temporary) / 'balance-snapshots'
            inventory.link(links, {'drugCode': 'TEST', 'itemMasterUid': ITEM}, CATALOG, writer)
            body = balance_body()
            body['lines'][0].update(closingStock=-1, countedQuantity=2)
            now = datetime(2026, 12, 20, 3, 2, tzinfo=timezone.utc)
            pending = inventory.submit_balance(root, links, body, writer, now)['snapshot']
            self.assertEqual(pending['lines'][0]['closingStock'], -1)
            self.assertEqual(pending['lines'][0]['countedQuantity'], 2)
            query = {'from': '2026-12-20', 'to': '2026-12-20'}
            self.assertEqual(inventory.balance_history(root, query)['snapshots'][0]['differenceCount'], 1)
            approval = {'snapshotId': body['snapshotId'], 'balanceDate': body['balanceDate'], 'pharmacistName': 'Synthetic Pharmacist'}
            approved = inventory.approve_balance(root, approval, [{'name': 'Synthetic Pharmacist', 'role': 'Pharmacist'}], writer, now)['snapshot']
            self.assertEqual(approved['lines'], pending['lines'])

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
                patch.object(app, 'INVENTORY_BALANCE_DIR', Path(temporary) / 'balance-snapshots'), \
                patch.object(app, 'INVENTORY_BIN_SEED', Path(temporary) / 'store-bins-reports.json'), \
                patch.object(app, 'INVENTORY_BIN_FILE', Path(temporary) / 'store-bins.json'), \
                patch.object(app, 'load_rx', side_effect=lambda col: [{'name': 'Synthetic Pharmacist', 'role': 'Pharmacist'}] if col == 'iv-staff' else CATALOG), \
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
                scope = dict(query, action='ledger-plan', drugCode='TEST', itemMasterUid=ITEM,
                             storeCode='48PH4', storeUid=inventory.STORE_UID)
                plan = post(scope)
                saved = post(dict(scope, action='ledger-save', revision=plan['revision'], startedAt=plan['startedAt'],
                                  batches=[{'window': plan['windows'][0], 'rows': []}]))
                self.assertTrue(saved['syncedAt'])
                bins = {'action': 'save-store-bins', 'storeCode': '48PH4', 'storeUid': inventory.STORE_UID,
                        'lines': [{'drugCode': 'TEST', 'itemMasterUid': ITEM, 'bins': ['BIN-1']}]}
                self.assertEqual(post(bins)['records']['TEST']['bins'], ['BIN-1'])
                self.assertEqual(post({'action': 'read-store-bins', 'storeCode': '48PH4'})['records']['TEST']['bins'], ['BIN-1'])
                body = {'action': 'sign', 'staffName': 'Synthetic Technician', 'orderNumber': ORDER, 'lines': [movement()]}
                result = post(body)
                self.assertEqual(result, post(body))
                self.assertEqual(post(query)['assignments'], result['assignments'])
                self.assertEqual(post({'action': 'history', 'from': app._bangkok_today(), 'to': app._bangkok_today()})['assignments'], result['assignments'])
                with self.assertRaises(urllib.error.HTTPError) as conflict:
                    post(dict(body, staffName='Other Technician'))
                self.assertEqual(conflict.exception.code, 409)
                snapshot = balance_body(balanceDate=app._bangkok_today())
                pending = post(dict(snapshot, action='submit-balance'))['snapshot']
                self.assertEqual(pending['status'], 'pending')
                reference = {'snapshotId': snapshot['snapshotId'], 'balanceDate': snapshot['balanceDate']}
                self.assertEqual(post(dict(reference, action='balance-snapshot'))['snapshot'], pending)
                approved = post(dict(reference, action='approve-balance', pharmacistName='Synthetic Pharmacist'))['snapshot']
                self.assertEqual(approved['status'], 'approved')
                self.assertEqual(post({'action': 'balance-history', 'from': snapshot['balanceDate'], 'to': snapshot['balanceDate']})['snapshots'][0]['approvedBy'], 'Synthetic Pharmacist')
            finally:
                server.shutdown()
                server.server_close()


if __name__ == '__main__':
    unittest.main()
