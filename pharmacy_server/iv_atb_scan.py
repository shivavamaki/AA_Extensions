"""Read-only Continuous Orders preview; pharmacy queue import is explicitly selected."""
import re
import json
import threading
import copy
import uuid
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

def candidates(raw, patient, find_preset, date, tracked_order_ids=(), tracked_names=()):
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
        tracked = (order.get('_id') or item.get('_id')) in tracked_order_ids or name.strip().casefold() in tracked_names
        if not tracked and not (preset and str(preset.get('type')).upper() == 'ATB') and not ATB.search(name):
            continue
        start, end = instant(order.get('startdate')), instant(order.get('enddate'))
        if start and start.date().isoformat() > date or end and end.date().isoformat() < date:
            continue
        frequency = first(order.get('frequencyuid'))
        # eMAR edits override the frequency master without changing it.
        overrides = order.get('overridefreqtimings') or []
        timings = [entry.get('timing') for entry in overrides if isinstance(entry, dict)] if overrides else frequency.get('timings') or []
        if overrides and (len(timings) != len(overrides) or any(instant(value) is None for value in timings)):
            raise ValueError('Invalid eMAR administration timing override; checking incomplete')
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
        if any(iv_worklist.superseded_daily_slot(current, incoming) for current in existing):
            skipped += 1
            continue
        identity = (incoming.get('patientvisituid'), incoming.get('orderItemId'), incoming.get('date'), str(incoming.get('slot') or '')[:5])
        if identity in seen:
            skipped += 1
            continue
        seen.add(identity)
        matches = [r for r in existing if iv_worklist.dose_key(r) == iv_worklist.dose_key(incoming)]
        if not matches:
            matches = [r for r in existing if str(r.get('orderItemId', '')).startswith('emar:') and r.get('hn') == incoming.get('hn') and
                r.get('visitNo') == incoming.get('visitNo') and r.get('slot', '')[:5] == incoming.get('slot', '')[:5] and
                iv_worklist.same_drug(r, incoming)]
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
                  'orderitemuid','startdate','enddate','frequencyuid','overridefreqtimings','dosage','dosageUOM')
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


def record_order_alerts(data_dir, patient, orders, atomic_write_json, date):
    """Persist read-only Arcus differences; never modify queued dose facts/status."""
    with iv_worklist._lock:
        rows = iv_worklist.load_day(data_dir, date)
        groups = {}
        for row in rows:
            same_visit = (row.get('patientvisituid') == patient['patientvisituid'] or
                (row.get('visitNo') and row.get('visitNo') == patient.get('visitNo') and row.get('hn') == patient.get('hn')))
            if same_visit and not row.get('removedAt') and row.get('status') not in ('cancelled','returned'):
                identity=row.get('orderItemId')
                if str(identity).startswith('emar:'):
                    matches=[order for order in orders if order['name'].strip().casefold()==(row.get('drug') or {}).get('name','').strip().casefold()]
                    if len(matches)==1: identity=matches[0]['orderItemId']
                groups.setdefault(identity, []).append(row)
        by_id = {order['orderItemId']: order for order in orders}
        created = 0
        for identity, group in groups.items():
            if not identity:
                continue
            anchor = sorted(group, key=lambda row: row['id'])[0]
            order = by_id.get(identity)
            if not order and str(identity).startswith('emar:'):
                matches = [item for item in orders if item['name'].strip().casefold() == (anchor.get('drug') or {}).get('name','').strip().casefold()]
                if len(matches) == 1:
                    order = matches[0]
                elif len(matches) > 1:
                    continue  # Ambiguous eMAR identity is not evidence of a change.
            drug = anchor.get('drug') or {}
            observed = [row for row in group if row.get('arcusObserved')]
            previous = max(observed,key=lambda row:row.get('arcusCheckedAt') or '') if observed else anchor
            baseline = previous.get('arcusObserved') or {
                'active': True, 'slots': sorted({str(row.get('slot') or '')[:5] for row in group}),
                'dose': drug.get('dose',''), 'frequency': drug.get('freq',''),
                'medicine': drug.get('name',''), 'review': '',
                'room': anchor.get('room',''), 'ward': anchor.get('ward',''), 'onBedBoard':True,
            }
            current = dict(baseline, active=bool(order), room=patient.get('room') or baseline['room'],
                           ward=patient.get('ward') or baseline['ward'],onBedBoard=not patient.get('rosterMissing'))
            if order:
                current.update(slots=sorted(order.get('slots') or []), dose=order.get('dose',''),
                    frequency=order.get('frequency',''), medicine=order.get('name',''), review=order.get('reason',''))
            labels = {'active':'Order no longer active / not found in active IV orders',
                'slots':'Administration time changed', 'dose':'Dose changed',
                'frequency':'Frequency changed', 'medicine':'Medicine changed',
                'review':'Order requires review', 'room':'Room changed', 'ward':'Ward changed',
                'onBedBoard':'Admission no longer on current Bed Board — review discharge/transfer'}
            for key, label in labels.items():
                if (key not in ('active','room','ward','onBedBoard') and not order) or baseline.get(key) == current.get(key):
                    continue
                if key == 'active' and current[key]:
                    label = 'Order active again'
                if key == 'onBedBoard' and current[key]:
                    label = 'Admission returned to current Bed Board'
                anchor.setdefault('orderAlerts', []).append({
                    'id': uuid.uuid4().hex, 'type': key, 'label': label,
                    'from': copy.deepcopy(baseline.get(key)), 'to': copy.deepcopy(current.get(key)),
                    'ts': iv_worklist._now_iso(), 'source': 'ArcusAir',
                })
                created += 1
            for member in group:
                member['arcusObserved'] = copy.deepcopy(current)
                member['arcusCheckedAt'] = iv_worklist._now_iso()
        if groups:
            anchor = sorted((row for group in groups.values() for row in group), key=lambda row: row['id'])[0]
            known = set(anchor.get('arcusKnownOrders') or groups.keys())
            queued_names = {(row.get('drug') or {}).get('name','').strip().casefold()
                for group in groups.values() for row in group if str(row.get('orderItemId','')).startswith('emar:')}
            for order in orders:
                if order['orderItemId'] not in known and order.get('name','').strip().casefold() not in queued_names:
                    anchor.setdefault('orderAlerts',[]).append({
                        'id':uuid.uuid4().hex,'type':'newOrder','label':'Active IV order not in queue',
                        'from':None,'to':order['name']+' · '+', '.join(order.get('slots') or []),
                        'ts':iv_worklist._now_iso(),'source':'ArcusAir'})
                    created += 1
            anchor['arcusKnownOrders'] = sorted(set(by_id) | {identity for identity in groups if identity})
        if groups:
            anchor.setdefault('arcusCheckLog', []).append({'ts':iv_worklist._now_iso(), 'ok':True, 'alerts':created})
        iv_worklist.save_day(data_dir,date,rows,atomic_write_json)
        return created


def record_check_failure(data_dir, patient, atomic_write_json, date):
    """Keep failed checks visible in dashboard history without claiming coverage."""
    with iv_worklist._lock:
        rows = iv_worklist.load_day(data_dir, date)
        matching = [row for row in rows if not row.get('removedAt') and
            (row.get('patientvisituid') == patient.get('patientvisituid') or
             (row.get('visitNo') and row.get('visitNo') == patient.get('visitNo') and row.get('hn') == patient.get('hn')))]
        if matching:
            anchor = min(matching, key=lambda row:row['id'])
            anchor.setdefault('arcusCheckLog', []).append({'ts':iv_worklist._now_iso(), 'ok':False,
                'error':'Could not verify current orders; session expired or response incomplete'})
            iv_worklist.save_day(data_dir,date,rows,atomic_write_json)
