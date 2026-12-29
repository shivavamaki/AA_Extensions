"""Shared medicine-to-Arcus UID links and preparation responsibility records."""
import json
import re
import threading
from datetime import date, datetime, timedelta, timezone
from math import isfinite
from pathlib import Path

STORE_UID = '5ee8433e65ec4421d19611d5'
STORE_NAMES = {'48PH4': 'Inpatient Pharmacy (Floor G)', '48PHO': 'Outpatient Pharmacy (Floor 1)',
               '48PHF': 'Pharmacy Floor 2'}
# The supplied Psychotropic stock report contains this code before it appears
# in the pharmacy medicine database. The client resolves its exact Arcus UID.
PRESET_CODES = {'51142933150000'}
UID = re.compile(r'^[a-f0-9]{24}$')
ORDER = re.compile(r'^[A-Za-z0-9][A-Za-z0-9._/-]{0,159}$')
OUTGOING = {'INVENTORIES.STOCKDISPENSE', 'PHARMACYMASTER.IPFILL'}
MOVEMENTS = OUTGOING | {'INVENTORIES.' + name for name in (
    'GOODSRECEIVE', 'TRANSFEROUT', 'TRANSFERIN', 'STOCKISSUE', 'VENDORRETURN',
    'STOCKADJUST', 'STOCKTRANSFERRETURN', 'MANUFACTURING', 'REPACKING',
    'MANUFACUTINGREPACKING', 'CANCELTRANSFER')} | {'PHARMACYMASTER.CANCELDISPENSE', 'COMMON.DISPENSERETURN'}
BANGKOK = timezone(timedelta(hours=7))
LOCK = threading.Lock()


class Conflict(ValueError):
    pass


def _load(path):
    if not Path(path).exists():
        return {'mappings': {}, 'assignments': {}}
    return json.loads(Path(path).read_text(encoding='utf-8'))


def _uid(value):
    if not isinstance(value, str) or not UID.fullmatch(value):
        raise ValueError('Enter a 24-character ArcusAir item master UID')
    return value


def _day(value):
    if not isinstance(value, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
        raise ValueError('Choose dates in YYYY-MM-DD format')
    return date.fromisoformat(value)


def _record_day(value):
    if not isinstance(value, str):
        raise ValueError('Invalid stock movement time')
    parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if parsed.tzinfo is None:
        raise ValueError('Stock movement time requires a timezone')
    return parsed.astimezone(BANGKOK).date()


def read(path, body, date_field='recordedAt'):
    start, end = _day(body.get('from')), _day(body.get('to'))
    if start > end:
        raise ValueError('Start date must precede end date')
    with LOCK:
        state = _load(path)
    return {'storeSelection': True, 'movementSignoff': True, 'ledgerSync': True, 'mappings': state['mappings'], 'assignments': {
        key: value for key, value in state['assignments'].items()
        if start <= _record_day(value[date_field]) <= end
    }}


def link(path, body, catalog, writer):
    code, item_uid = body.get('drugCode'), _uid(body.get('itemMasterUid'))
    if not isinstance(code, str) or not (code in PRESET_CODES or (code in catalog and catalog[code].get('name'))):
        raise ValueError('Choose a medicine from the pharmacy database')
    with LOCK:
        state = _load(path)
        if any(uid == item_uid and other != code for other, uid in state['mappings'].items()):
            raise Conflict('This item master UID is already linked to another medicine')
        if state['mappings'].get(code) != item_uid:
            state['mappings'][code] = item_uid
            writer(path, state)
        return {'mappings': state['mappings']}


def sign(path, body, writer, now=None, require_store=False, allow_movements=False):
    staff, order, lines = body.get('staffName'), body.get('orderNumber'), body.get('lines')
    if not isinstance(staff, str) or not staff.strip() or len(staff.strip()) > 100:
        raise ValueError('Enter your name')
    if not isinstance(order, str) or not (ORDER.fullmatch(order) or (allow_movements and order == '')):
        raise ValueError('Choose a valid order number')
    if not isinstance(lines, list) or not lines:
        raise ValueError('Choose at least one stock movement')
    if not order and len(lines) != 1:
        raise ValueError('Sign a movement without an order number individually')
    staff = staff.strip()
    staff_id = staff if re.fullmatch(r'[0-9]{6}', staff) else ''
    if staff.isascii() and staff.isdigit() and not staff_id:
        raise ValueError('Technician ID must contain exactly 6 digits')
    stamp = (now or datetime.now(timezone.utc)).isoformat().replace('+00:00', 'Z')
    with LOCK:
        state = _load(path)
        requested = {}
        selected_store = None
        for line in lines:
            if not isinstance(line, dict):
                raise ValueError('Invalid stock movement')
            ident = _uid(line.get('id'))
            item_uid = _uid(line.get('itemMasterUid'))
            code = line.get('drugCode')
            quantity = line.get('quantity')
            movement = line.get('movementType')
            recorded_at = line.get('recordedAt')
            _record_day(recorded_at)
            if require_store and (not line.get('storeCode') or not line.get('storeUid')):
                raise ValueError('Choose a pharmacy store before signing')
            store_code = line.get('storeCode', '48PH4')
            store_uid = _uid(line.get('storeUid', STORE_UID))
            if store_code not in STORE_NAMES or (store_uid == STORE_UID and store_code != '48PH4'):
                raise ValueError('Invalid pharmacy store code or UID')
            store = (store_code, store_uid)
            if selected_store is not None and store != selected_store:
                raise ValueError('Sign only movements from the same pharmacy store')
            selected_store = store
            if (not isinstance(code, str) or line.get('orderNumber') != order or movement not in (MOVEMENTS if allow_movements else OUTGOING)
                    or type(quantity) not in (float, int) or not isfinite(quantity) or (not allow_movements and quantity >= 0)
                    or ident in requested):
                raise ValueError('Choose distinct, valid stock movements for this sign-off')
            record = {'id': ident, 'storeUid': store_uid, 'drugCode': code, 'itemMasterUid': item_uid,
                      'orderNumber': order, 'quantity': quantity, 'movementType': movement,
                      'recordedAt': recorded_at, 'staffName': staff, 'signedAt': stamp}
            # Keep original sign-offs idempotent even if an older client sent
            # only the required movement fields or catalog labels later change.
            previous = state['assignments'].get(ident)
            if previous:
                if any(previous.get(key) != value for key, value in record.items() if key != 'signedAt'):
                    raise Conflict('A selected movement is already signed or its details changed. Refresh the ledger.')
                record = previous
            elif state['mappings'].get(code) != item_uid:
                raise Conflict('Medicine UID link changed. Reload the ledger before signing.')
            else:
                record['storeCode'] = store_code
                record['storeName'] = STORE_NAMES[store_code]
                record['staffId'] = staff_id or None
                record['identityMethod'] = 'staff-id' if staff_id else 'name'
                for key, maximum in (('drugName', 300), ('unit', 100), ('reference', 160), ('batchId', 160), ('movementLabel', 100)):
                    value = line.get(key)
                    if isinstance(value, str) and value.strip():
                        record[key] = value.strip()[:maximum]
            requested[ident] = record
        if any(ident not in state['assignments'] for ident in requested):
            state['assignments'].update(requested)
            writer(path, state)
    return {'assignments': requested}


SNAPSHOT_ID = re.compile(r'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$')


def _snapshot_path(root, balance_date, ident):
    day = _day(balance_date)
    if not isinstance(ident, str) or not SNAPSHOT_ID.fullmatch(ident):
        raise ValueError('Invalid balance snapshot ID')
    return Path(root) / day.isoformat() / (ident + '.json')


def _snapshot_time(value):
    _record_day(value)
    return datetime.fromisoformat(value.replace('Z', '+00:00')).astimezone(timezone.utc)


def _snapshot_stamp(value):
    return value.astimezone(timezone.utc).isoformat().replace('+00:00', 'Z')


def _ledger_windows(days, start, end, full):
    """Group missing Bangkok days and the open day's tail into source requests."""
    windows = []
    day = start
    while day <= end:
        key = day.isoformat()
        midnight = datetime.combine(day, datetime.min.time(), BANGKOK)
        saved = days.get(key)
        if full or not saved:
            since = midnight
        elif saved['complete']:
            day += timedelta(days=1)
            continue
        else:
            # Use the start of the previous fetch, including empty results.
            # A fetch spanning midnight still needs a final pass for that day.
            since = max(midnight, _snapshot_time(saved['startedAt']) - timedelta(minutes=5))
        if windows and windows[-1]['to'] == (day - timedelta(days=1)).isoformat() and since == midnight:
            windows[-1]['to'] = key
        else:
            windows.append({'from': key, 'to': key, 'since': _snapshot_stamp(since)})
        day += timedelta(days=1)
    return windows


def _ledger_row(row, store_uid, store_code, item_uid, since, end):
    if not isinstance(row, dict) or (row.get('storeUid'), row.get('storeCode'), row.get('itemMasterUid')) != (
            store_uid, store_code, item_uid):
        raise ValueError('Movement does not match the selected store and medicine')
    _uid(row.get('id'))
    _uid(row.get('batchStockUid'))
    recorded = _snapshot_time(row.get('recordedAt'))
    if recorded < since or recorded.astimezone(BANGKOK).date() > end:
        raise ValueError('Movement outside the requested ledger window')
    if not isinstance(row.get('movementType'), str) or row['movementType'] not in MOVEMENTS:
        raise ValueError('Unknown stock movement type')
    for field in ('quantity', 'stockInHand'):
        value = row.get(field)
        if field == 'stockInHand' and value is None:
            continue
        if type(value) not in (int, float) or not isfinite(value):
            raise ValueError('Invalid ledger quantity')
    fields = ('transactionRefItemUid', 'orderNumber', 'reference', 'movementLabel', 'batchId')
    if any(not isinstance(row.get(key), str) for key in fields) or not isinstance(row.get('orderNumbers'), list):
        raise ValueError('Invalid ledger details')
    if any(not isinstance(order, str) for order in row['orderNumbers']):
        raise ValueError('Invalid ledger order numbers')
    # Only persist the normalized movement. Display metadata and sign-offs are live.
    record = {key: row[key] for key in (*fields, 'id', 'batchStockUid', 'orderNumbers', 'movementType', 'quantity')}
    record.update(recordedAt=_snapshot_stamp(recorded), stockInHand=row.get('stockInHand'))
    return record


def _replace_ledger_window(days, window, rows, scope, started, saved_at):
    since = _snapshot_time(window['since'])
    end = _day(window['to'])
    if not isinstance(rows, list):
        raise ValueError('Expected stock movements')
    incoming = {}
    for row in rows:
        record = _ledger_row(row, *scope, since, end)
        key = _record_day(record['recordedAt']).isoformat()
        incoming.setdefault(key, []).append(record)
    day = _day(window['from'])
    while day <= end:
        key = day.isoformat()
        previous = days.get(key, {}).get('rows', [])
        # Replace the entire overlap, preserving source order and genuine duplicate
        # occurrences. An empty response can also remove a corrected movement.
        kept = [row for row in previous if _snapshot_time(row['recordedAt']) < since]
        fresh = incoming.get(key, [])
        if kept and fresh and fresh[0]['stockInHand'] is None:
            balance = kept[-1]['stockInHand']
            if balance is not None:
                for row in fresh:
                    balance += row['quantity']
                    row['stockInHand'] = balance
        days[key] = {'rows': kept + fresh, 'startedAt': _snapshot_stamp(started), 'savedAt': saved_at,
                     'complete': day < started.astimezone(BANGKOK).date()}
        day += timedelta(days=1)


def ledger_sync(links_path, body, writer=None, now=None):
    """Plan a refresh or atomically commit its completed windows for one medicine."""
    store_uid, item_uid = _uid(body.get('storeUid')), _uid(body.get('itemMasterUid'))
    code = body.get('storeCode')
    if code not in STORE_NAMES or (store_uid == STORE_UID and code != '48PH4'):
        raise ValueError('Choose a valid pharmacy store')
    start, end = _day(body.get('from')), _day(body.get('to'))
    now = now or datetime.now(timezone.utc)
    now = now.replace(microsecond=now.microsecond // 1000 * 1000)
    started = _snapshot_time(body.get('startedAt')) if writer else now
    if start > end or started > now or start > started.astimezone(BANGKOK).date():
        raise ValueError('Invalid ledger dates')
    end = min(end, started.astimezone(BANGKOK).date())
    path = Path(links_path).parent / 'ledger' / code / store_uid / (item_uid + '.json')
    with LOCK:
        if _load(links_path)['mappings'].get(body.get('drugCode')) != item_uid:
            raise Conflict('Medicine link changed. Reload Inventory Control.')
        cache = json.loads(path.read_text(encoding='utf-8')) if path.exists() else {'revision': 0, 'days': {}}
        days = cache['days']
        windows = _ledger_windows(days, start, end, body.get('full') is True)
        if not writer and windows:
            return {'windows': windows, 'revision': cache['revision'], 'startedAt': _snapshot_stamp(started)}
        if writer:
            if body.get('revision') != cache['revision']:
                raise Conflict('Another user refreshed this medicine. Refresh again.')
            batches = body.get('batches')
            if not windows or not isinstance(batches, list) or len(batches) != len(windows):
                raise ValueError('Incomplete ledger refresh')
            saved_at = _snapshot_stamp(now)
            for window, batch in zip(windows, batches):
                if not isinstance(batch, dict) or batch.get('window') != window:
                    raise ValueError('Ledger window changed. Refresh again.')
                _replace_ledger_window(days, window, batch.get('rows'), (store_uid, code, item_uid), started, saved_at)
            cache['revision'] += 1
            writer(path, cache)
        selected = [days[key] for key in sorted(days) if start.isoformat() <= key <= end.isoformat()]
        rows = [dict(row, storeUid=store_uid, storeCode=code, storeName=STORE_NAMES[code], itemMasterUid=item_uid)
                for day in selected for row in day['rows']]
        return {'windows': [], 'rows': rows, 'syncedAt': max((day['savedAt'] for day in selected), default=None)}


def _snapshot_person(value):
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > 100:
        raise ValueError('Enter your name or 6-digit staff ID')
    person = value.strip()
    if person.isascii() and person.isdigit() and len(person) != 6:
        raise ValueError('Staff ID must contain exactly 6 digits')
    return person


def submit_balance(root, links_path, body, writer, now=None):
    now = now or datetime.now(timezone.utc)
    ident, balance_date = body.get('snapshotId'), body.get('balanceDate')
    target = _snapshot_path(root, balance_date, ident)
    if _day(balance_date) > now.astimezone(BANGKOK).date():
        raise ValueError('Choose today or an earlier balance date')
    checker = _snapshot_person(body.get('checkedBy'))
    store_code, store_uid = body.get('storeCode'), _uid(body.get('storeUid'))
    if store_code not in STORE_NAMES or (store_uid == STORE_UID and store_code != '48PH4'):
        raise ValueError('Choose a valid pharmacy store')
    lines = body.get('lines')
    if not isinstance(lines, list) or not lines or len(lines) > 2000:
        raise ValueError('Select and confirm at least one medicine')
    checked_lines = []
    codes = set()
    item_uids = set()
    for line in lines:
        if not isinstance(line, dict):
            raise ValueError('Invalid balance confirmation')
        code, item_uid = line.get('drugCode'), _uid(line.get('itemMasterUid'))
        name, unit = line.get('drugName'), line.get('unit', '')
        quantity, counted = line.get('closingStock'), line.get('countedQuantity')
        if (not isinstance(code, str) or not code or len(code) > 160 or code in codes or item_uid in item_uids
                or not isinstance(name, str) or not name.strip() or len(name) > 300
                or not isinstance(unit, str) or len(unit) > 100
                or type(quantity) not in (int, float) or not isfinite(quantity)
                or type(counted) not in (int, float) or not isfinite(counted) or counted < 0
                or line.get('confirmed') is not True):
            raise ValueError('Each medicine must have a distinct, confirmed non-negative physical count and a valid closing stock')
        fetched, confirmed = _snapshot_time(line.get('fetchedAt')), _snapshot_time(line.get('confirmedAt'))
        if confirmed < fetched:
            raise ValueError('Confirm counts after loading their balances')
        codes.add(code)
        item_uids.add(item_uid)
        checked_lines.append({'drugCode': code, 'itemMasterUid': item_uid, 'drugName': name.strip(), 'unit': unit.strip(),
                              'closingStock': quantity, 'countedQuantity': counted, 'confirmed': True,
                              'fetchedAt': _snapshot_stamp(fetched), 'confirmedAt': _snapshot_stamp(confirmed)})
    record = {'snapshotId': ident, 'balanceDate': balance_date, 'storeCode': store_code,
              'storeUid': store_uid, 'storeName': STORE_NAMES[store_code], 'checkedBy': checker,
              'lines': sorted(checked_lines, key=lambda line: line['drugCode'])}
    with LOCK:
        if target.exists():
            saved = _load_balance(target)
            if any(saved.get(key) != value for key, value in record.items()):
                raise Conflict('Snapshot already exists with different checks. Start a new balance check.')
            return {'snapshot': saved}
        mappings = _load(links_path)['mappings']
        if any(mappings.get(line['drugCode']) != line['itemMasterUid'] for line in checked_lines):
            raise Conflict('A medicine UID link changed. Refresh balances and confirm the counts again.')
        record.update(status='pending', submittedAt=_snapshot_stamp(now), approvedBy=None, approvedAt=None)
        writer(target, record)
        return {'snapshot': record}


def _load_balance(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def balance_snapshot(root, body):
    target = _snapshot_path(root, body.get('balanceDate'), body.get('snapshotId'))
    with LOCK:
        if not target.is_file():
            raise ValueError('Balance snapshot was not found')
        return {'snapshot': _load_balance(target)}


def balance_history(root, body):
    start, end = _day(body.get('from')), _day(body.get('to'))
    if start > end or (end - start).days > 365:
        raise ValueError('Choose a date range of at most 366 days')
    store_code = body.get('storeCode', '')
    state = body.get('status', '')
    if (store_code and store_code not in STORE_NAMES) or state not in ('', 'pending', 'approved'):
        raise ValueError('Invalid balance record filter')
    records = []
    current = start
    while current <= end:
        for path in (Path(root) / current.isoformat()).glob('*.json'):
            record = _load_balance(path)
            if (store_code and record['storeCode'] != store_code) or (state and record['status'] != state):
                continue
            summary = {key: value for key, value in record.items() if key != 'lines'}
            summary['medicineCount'] = len(record['lines'])
            summary['differenceCount'] = sum(line['closingStock'] != line['countedQuantity'] for line in record['lines'])
            records.append(summary)
        current += timedelta(days=1)
    records.sort(key=lambda row: (row['submittedAt'], row['snapshotId']), reverse=True)
    return {'snapshots': records}


def approve_balance(root, body, staff, writer, now=None):
    target = _snapshot_path(root, body.get('balanceDate'), body.get('snapshotId'))
    pharmacist = _snapshot_person(body.get('pharmacistName'))
    with LOCK:
        if not target.is_file():
            raise ValueError('Balance snapshot was not found')
        record = _load_balance(target)
        if record['status'] == 'approved':
            if record['approvedBy'] != pharmacist:
                raise Conflict('This balance snapshot has already been approved')
            return {'snapshot': record}
        if not any(isinstance(person, dict) and person.get('name') == pharmacist and
                   str(person.get('role', '')).strip().lower() == 'pharmacist' for person in staff):
            raise ValueError('Select a pharmacist from the pharmacy staff directory')
        if record['checkedBy'].casefold() == pharmacist.casefold():
            raise ValueError('A different pharmacist must approve this count')
        record.update(status='approved', approvedBy=pharmacist,
                      approvedAt=_snapshot_stamp(now or datetime.now(timezone.utc)), approvalIdentityMethod='staff-selection')
        writer(target, record)
        return {'snapshot': record}


def _bin_database(path):
    if not Path(path).exists():
        return {'stores': {}}
    return json.loads(Path(path).read_text(encoding='utf-8'))


def _bin_records(seed_path, live_path, code):
    seed = _bin_database(seed_path).get('stores', {}).get(code, {})
    live = _bin_database(live_path).get('stores', {}).get(code, {})
    return {**seed, **live}


def read_store_bins(seed_path, live_path, body):
    code = body.get('storeCode')
    if code not in STORE_NAMES:
        raise ValueError('Choose a valid pharmacy store')
    drug_codes = body.get('drugCodes')
    if drug_codes is not None and (not isinstance(drug_codes, list) or any(not isinstance(item, str) for item in drug_codes)):
        raise ValueError('Invalid medicine codes')
    with LOCK:
        records = _bin_records(seed_path, live_path, code)
    if drug_codes is not None:
        records = {item: records[item] for item in drug_codes if item in records}
    return {'storeCode': code, 'records': records}


def save_store_bins(live_path, links_path, body, writer, now=None):
    store_code, store_uid = body.get('storeCode'), _uid(body.get('storeUid'))
    if store_code not in STORE_NAMES or (store_uid == STORE_UID and store_code != '48PH4'):
        raise ValueError('Choose a valid pharmacy store')
    lines = body.get('lines')
    if not isinstance(lines, list) or not lines or len(lines) > 2000:
        raise ValueError('Choose medicines whose bins were returned by ArcusAir')
    observed = _snapshot_stamp(now or datetime.now(timezone.utc))
    requested = {}
    with LOCK:
        mappings = _load(links_path)['mappings']
        for line in lines:
            if not isinstance(line, dict):
                raise ValueError('Invalid store bin record')
            code, item_uid, bins = line.get('drugCode'), _uid(line.get('itemMasterUid')), line.get('bins')
            if (not isinstance(code, str) or code in requested or not isinstance(bins, list) or len(bins) > 100
                    or any(not isinstance(value, str) or not value.strip() or len(value.strip()) > 100 for value in bins)):
                raise ValueError('Invalid medicine or store bin')
            if mappings.get(code) != item_uid:
                raise Conflict('Medicine UID link changed. Reload before updating store bins.')
            requested[code] = {'bins': sorted({value.strip() for value in bins}), 'source': 'ArcusAir',
                               'observedAt': observed, 'itemMasterUid': item_uid, 'storeUid': store_uid}
        live = _bin_database(live_path)
        live.setdefault('stores', {}).setdefault(store_code, {}).update(requested)
        writer(live_path, live)
    return {'storeCode': store_code, 'records': requested}
