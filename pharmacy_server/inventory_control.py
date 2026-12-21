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
    return {'storeSelection': True, 'movementSignoff': True, 'mappings': state['mappings'], 'assignments': {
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
