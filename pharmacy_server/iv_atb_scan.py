"""Read-only Continuous Orders preview; pharmacy queue import is explicitly selected."""
import re
import json
import threading
from datetime import datetime, timedelta, timezone
import iv_worklist

BKK = timezone(timedelta(hours=7))
# Fallback identification only; preparation rules always come from the pharmacy master.
ATB = re.compile(r"cefazolin|ceftriaxone|cefotaxime|ceftazidime|cefepime|cefuroxime|cefoxitin|ceftaroline|ceftolozane|meropenem|imipenem|ertapenem|doripenem|piperacillin|tazobactam|ampicillin|amoxicillin|sulbactam|penicillin|vancomycin|teicoplanin|amikacin|gentamicin|tobramycin|netilmicin|ciprofloxacin|levofloxacin|moxifloxacin|metronidazole|clindamycin|colistin|polymyxin|linezolid|daptomycin|tigecycline|azithromycin|fosfomycin|rocephin|tazocin|tienam|invanz|meronem|cravit|avelox|flagyl", re.I)

def first(value):
    return (value[0] if value else {}) if isinstance(value, list) else value or {}

def uid(value):
    return first(value).get('_id', '') if isinstance(value, (dict, list)) else value or ''

def instant(value):
    try:
        return datetime.fromisoformat(str(value).replace('Z', '+00:00')).astimezone(BKK)
    except (ValueError, TypeError):
        return None

def candidates(raw, patient, find_preset, date):
    output = []
    seen = set()
    for item in raw.get('orderitems') or []:
        order = item.get('patientorderitems') or {}
        # Validate API identity; never attach another admission's response to this row.
        if uid(item.get('patientvisituid')) != patient['patientvisituid'] or uid(item.get('patientuid')) != patient['patientuid']:
            raise ValueError('ArcusAir response does not match the requested patient visit')
        status = first(order.get('statusuid')).get('valuedescription', '')
        if order.get('isactive') is not True or re.search(r'cancel|discontinu|stop|off|complet', status, re.I):
            continue
        if item.get('ispatientdeceased') or order.get('isdiluent'):
            continue
        route = first(order.get('routeuid'))
        route_text = route.get('valuedescription') or route.get('relatedvalue') or ''
        if not re.search(r'intraven|^iv(?:\b|$)', route_text, re.I):
            continue
        name = order.get('orderitemname') or ''
        code = order.get('chargecode') or first(order.get('orderitemuid')).get('code') or ''
        preset = find_preset(code, name)
        if not (preset and str(preset.get('type')).upper() == 'ATB') and not ATB.search(name):
            continue
        start, end = instant(order.get('startdate')), instant(order.get('enddate'))
        if start and start.date().isoformat() > date or end and end.date().isoformat() < date:
            continue
        frequency = first(order.get('frequencyuid'))
        timings = frequency.get('timings') or []
        reason = ''
        if frequency.get('type') != 'EXACT TIME' or not timings:
            reason = 'No scheduled administration times (PRN or incomplete schedule)'
        elif not preset:
            reason = 'Preparation preset required'
        elif preset.get('wardPrepares'):
            reason = 'Prepared on ward'
        elif not (preset.get('stabilityHours') or preset.get('shelfDays')):
            reason = 'Stability rule required in preparation preset'
        order_id = order.get('_id') or item.get('_id')
        if not order_id or order_id in seen:
            continue
        seen.add(order_id)
        dose = str(order.get('dosage') if order.get('dosage') is not None else '') + ' ' + first(order.get('dosageUOM')).get('valuedescription', '')
        parsed = dict(patient, orderItemId=order_id, orderNumber=item.get('ordernumber'),
            drug=name, code=code, dose=dose.strip(), route=route_text,
            freq=frequency.get('name', ''), timings=timings)
        rows = iv_worklist.expand_order(parsed, preset, date) if not reason else []
        rows = [row for row in rows if (not start or instant(row['dueAt']) >= start) and (not end or instant(row['dueAt']) <= end)]
        for row in rows:
            row['visitNo'] = patient.get('visitNo', '')
            row['isChild'] = patient.get('isChild', False)
            row['drug']['solvent'] = iv_worklist.pick_diluent(preset, iv_worklist.parse_dose_mg(dose), row['isChild'])
            row['drug']['nickname'] = preset.get('nickname', '')
            row['drug']['stabilityHours'] = preset.get('stabilityHours') or preset.get('shelfDays', 0) * 24
            row['drug']['had'] = bool(preset.get('had'))
        output.append({'orderItemId': order_id, 'name': name, 'dose': dose.strip(),
            'frequency': frequency.get('name', ''), 'slots': [r['slot'] for r in rows],
            'reason': reason or ('No doses scheduled today' if not rows else ''), 'rows': rows})
    return output

def prepare_import(rows, existing, user):
    """Bridge eMAR identities conservatively; never rewrite a mixed bag or a note."""
    output, skipped = [], 0
    seen = set()
    for incoming in rows:
        identity = (incoming.get('patientvisituid'), incoming.get('orderItemId'), incoming.get('date'), str(incoming.get('slot') or '')[:5])
        if identity in seen:
            skipped += 1
            continue
        seen.add(identity)
        matches = [r for r in existing if iv_worklist.dose_key(r) == iv_worklist.dose_key(incoming)]
        if not matches:
            matches = [r for r in existing if str(r.get('orderItemId', '')).startswith('emar:') and r.get('hn') == incoming.get('hn') and
                r.get('visitNo') == incoming.get('visitNo') and r.get('slot', '')[:5] == incoming.get('slot', '')[:5] and
                (r.get('drug', {}).get('code') == incoming['drug'].get('code') and incoming['drug'].get('code') or
                 r.get('drug', {}).get('name', '').strip().casefold() == incoming['drug']['name'].strip().casefold())]
        if len(matches) > 1:
            skipped += 1
            continue
        if matches:
            current = matches[0]
            if current.get('removedAt') or current.get('status') in ('cancelled', 'returned'):
                skipped += 1
                continue
            row = dict(incoming, patientvisituid=current.get('patientvisituid'),
                orderItemId=current.get('orderItemId'), orderNumber=current.get('orderNumber'),
                date=current.get('date'), slot=current.get('slot'))
            row.pop('note', None)
            if current.get('status') not in ('ordered', 'pending'):
                row['drug'] = current.get('drug', {})
                row['dueAt'] = current.get('dueAt')
        else:
            row = dict(incoming, auditLog=[{'ts': iv_worklist._now_iso(), 'user': user,
                'action': 'Added after Scan All IV ATB review'}])
        output.append(row)
    return output, skipped


def bedboard_patients(raw, date):
    """Bed Board _id is the visit UID; patientuid._id is the patient UID."""
    visits = raw.get('patientvisits')
    if not isinstance(visits, list):
        raise ValueError('Invalid Bed Board response')
    patients = []
    day = datetime.fromisoformat(date).date()
    for visit in visits:
        if re.search(r'final\s*discharge|cancel', first(visit.get('visitstatusuid')).get('valuedescription', ''), re.I):
            continue
        person = first(visit.get('patientuid'))
        if not isinstance(person, dict):
            raise ValueError('Bed Board patient identity is missing')
        puid, vid = person.get('_id'), visit.get('_id')
        if not all(re.fullmatch(r'[a-fA-F0-9]{24}', str(v or '')) for v in (puid, vid)):
            raise ValueError('Bed Board patient or visit UID is invalid')
        admission = visit.get('visitid', '')
        if not re.fullmatch(r'I48-\d{2}-\d{6,7}', admission):
            raise ValueError('Bed Board admission number is invalid')
        beds = [bed for bed in visit.get('bedoccupancy') or [] if bed.get('isactive') is True]
        bed = max(beds, key=lambda b: str(b.get('startdate') or '')) if beds else {}
        names = [person.get('localfirstname'), person.get('locallastname')]
        if not any(names):
            names = [person.get('firstname'), person.get('lastname')]
        dob = instant(person.get('dateofbirth'))
        if not dob:
            raise ValueError('Patient age is unavailable; cannot choose adult/child preparation')
        age = day.year - dob.year - ((day.month, day.day) < (dob.month, dob.day))
        patients.append({'patientuid': puid, 'patientvisituid': vid, 'visitNo': admission,
            'hn': person.get('mrn', ''), 'name': ' '.join(n for n in names if n).strip(),
            'ward': first(bed.get('warduid')).get('name', ''),
            'room': first(bed.get('beduid')).get('name', ''), 'isChild': age < 15})
    return patients


_CACHE_LOCK = threading.RLock()

def scan_cache(data_dir, date, organisation, visit, value=None, write=None):
    """Daily shared successful fetches only. Never store session headers/tokens."""
    path = data_dir / 'iv-atb-scans' / (date + '.json')
    key = str(organisation) + ':' + str(visit)
    with _CACHE_LOCK:
        try:
            stored = json.loads(path.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            stored = {}
        if value is None:
            return stored.get(key)
        # Keep only fields needed to rebuild preview/rows, not full patient API payloads.
        fields = ('_id','isactive','isdiluent','statusuid','routeuid','orderitemname','chargecode',
                  'orderitemuid','startdate','enddate','frequencyuid','dosage','dosageUOM')
        items = []
        for item in value:
            order = item.get('patientorderitems') or {}
            items.append({k:item[k] for k in ('_id','patientuid','patientvisituid','ordernumber','ispatientdeceased') if k in item})
            items[-1]['patientorderitems'] = {k:order[k] for k in fields if k in order}
        result = {'fetchedAt':iv_worklist._now_iso(), 'orderitems':items}
        stored[key] = result
        path.parent.mkdir(parents=True, exist_ok=True)
        write(path, stored)
        return result
