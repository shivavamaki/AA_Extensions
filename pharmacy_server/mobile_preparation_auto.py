"""Durable outbound-only mobile snapshot publishing after an allocation click.

An allocation click is a source event, never proof of ArcusAir completion.
All tests use temporary directories and an injected Cloudflare transport.
"""
from datetime import datetime, timezone, timedelta
import hashlib
import json
import os
from pathlib import Path
import re
import threading
import time
import urllib.request
import urllib.error

WORKER = 'https://bkn-mobile-preparation.bknpharmacy555-fa7.workers.dev'
LOCK = threading.RLock()
PUBLISH_LOCK = threading.Lock()
WAKE = threading.Event()
_thread = None


class AutoError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def _write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix('.tmp')
    with tmp.open('w', encoding='utf-8') as stream:
        json.dump(value, stream, ensure_ascii=False, indent=2)
        stream.flush()
        os.fsync(stream.fileno())
    os.replace(tmp, path)


def _day(now):
    return datetime.fromtimestamp(now/1000, timezone(timedelta(hours=7))).strftime('%Y-%m-%d')


def _captured(value):
    if not isinstance(value, str):
        raise AutoError(400, 'Invalid capture timestamp')
    try:
        parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
        if parsed.tzinfo is None:
            raise ValueError()
        return int(parsed.timestamp()*1000)
    except (ValueError, OverflowError):
        raise AutoError(400, 'Invalid capture timestamp') from None


def validate(body):
    if not isinstance(body, dict) or set(body) != {'eventId','orderNumber','sourceCapturedAt','medicineRows','sourceEvent'}:
        raise AutoError(400, 'Only minimal allocation-click fields are allowed')
    if not isinstance(body['eventId'], str) or not re.fullmatch(r'evt_[a-f0-9]{32}',body['eventId']):
        raise AutoError(400, 'Invalid event identity')
    if not isinstance(body['orderNumber'], str) or not re.fullmatch(r'[IOE][A-Za-z0-9._/-]{1,159}', body['orderNumber']):
        raise AutoError(400, 'Invalid order number')
    if body['sourceEvent'] != 'first_check_allocate_clicked':
        raise AutoError(400, 'Only First Check allocation clicks are accepted')
    captured = _captured(body['sourceCapturedAt'])
    rows = body['medicineRows']
    if not isinstance(rows, list) or not 1 <= len(rows) <= 200:
        raise AutoError(400, 'Current medicine rows required')
    ids = set()
    for row in rows:
        if not isinstance(row, dict) or set(row) != {'rowId','code','sourceChecked'}:
            raise AutoError(400, 'Extra medicine fields are refused')
        if (not isinstance(row['rowId'], str) or not re.fullmatch(r'[0-9]{1,4}',row['rowId']) or row['rowId'] in ids or
            not isinstance(row['code'], str) or not 1 <= len(row['code']) <= 80 or re.search(r'[\x00-\x1f\x7f]',row['code']) or
            row['sourceChecked'] is not False):
            raise AutoError(400, 'Invalid medicine code or barcode-check flag')
        ids.add(row['rowId'])
    return captured


def status(root, event_id):
    if not re.fullmatch(r'evt_[a-f0-9]{32}',event_id):
        raise AutoError(400,'Invalid event identity')
    with LOCK:
        try:
            doc = json.loads((Path(root)/'events'/(event_id+'.json')).read_text(encoding='utf-8'))
        except FileNotFoundError:
            raise AutoError(404,'Unknown mobile publication event') from None
    return {key:doc[key] for key in ('eventId','state','packageId','revision','message')}


def enqueue(root, body, usernames, now=None):
    now = int(time.time()*1000) if now is None else now
    captured = validate(body)
    root = Path(root)
    event_path = root/'events'/(body['eventId']+'.json')
    assigned = list(dict.fromkeys(s.strip() for s in os.environ.get('BKN_MOBILE_ASSIGNED_STAFF','IPD_Mobile').split(',') if s.strip()))
    if not 1 <= len(assigned) <= 40 or any(name not in usernames for name in assigned):
        raise AutoError(503,'Configure existing pharmacy usernames in BKN_MOBILE_ASSIGNED_STAFF')
    with LOCK:
        if event_path.exists():
            prior = json.loads(event_path.read_text(encoding='utf-8'))
            if prior['source'] != body:
                raise AutoError(409,'Event identity already has different content')
            return status(root,body['eventId'])
        if captured > now+30000 or now-captured>300000 or _day(captured)!=_day(now):
            raise AutoError(409,'Allocation snapshot expired. Review the current order again.')
        package_id = 'pkg_'+hashlib.sha256((_day(now)+':'+body['orderNumber']).encode()).hexdigest()[:32]
        index_path = root/'orders'/(package_id+'.json')
        index = json.loads(index_path.read_text(encoding='utf-8')) if index_path.exists() else {'revision':0}
        fingerprint = hashlib.sha256(json.dumps([body['medicineRows'],assigned],sort_keys=True).encode()).hexdigest()
        if index.get('fingerprint') == fingerprint:
            previous = root/'events'/(index['eventId']+'.json')
            if previous.exists():
                prior = json.loads(previous.read_text(encoding='utf-8'))
                if prior['state']=='published' or (prior['state']=='queued' and now-_captured(prior['source']['sourceCapturedAt'])<300000):
                    return status(root,prior['eventId'])
        revision = index['revision']+1
        package = {'schemaVersion':1,'packageId':package_id,'revision':revision,
                   'orderNumber':body['orderNumber'],'sourceCapturedAt':body['sourceCapturedAt'],
                   'medicineRows':body['medicineRows'],'sourceEvent':body['sourceEvent'],'assignedStaffIds':assigned}
        doc = {'eventId':body['eventId'],'state':'queued','packageId':package_id,'revision':revision,
               'message':'Saved on pharmacy server; waiting for Cloudflare publication',
               'source':body,'package':package,'fingerprint':fingerprint}
        # Reserve the revision first. A crash may leave a gap, never reuse a revision for different content.
        _write(index_path, {'eventId':body['eventId'],'revision':revision,'fingerprint':fingerprint})
        _write(event_path,doc)
    WAKE.set()
    return status(root,body['eventId'])


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise AutoError(503,'Cloudflare redirected the publication request')


def cloud(path, secret, package=None):
    req = urllib.request.Request(WORKER+path, data=None if package is None else json.dumps(package).encode(),
        method='GET' if package is None else 'PUT', headers={'Authorization':'Bearer '+secret,
        'Content-Type':'application/json','Accept':'application/json','User-Agent':'BKN-Mobile-Bridge/0.2'})
    try:
        with urllib.request.build_opener(NoRedirect()).open(req,timeout=20) as response:
            raw = response.read(262145)
            if len(raw)>262144:
                raise AutoError(503,'Cloudflare response was too large')
            return json.loads(raw)
    except urllib.error.HTTPError as error:
        raise AutoError(error.code,'Cloudflare refused publication') from None


def _matches(package, result):
    published = result.get('package',{})
    return (all(published.get(key)==package.get(key) for key in
        ('schemaVersion','packageId','revision','orderNumber','medicineRows','sourceEvent')) and
        _captured(published.get('sourceCapturedAt'))==_captured(package['sourceCapturedAt']) and
        sorted(result.get('assignedStaffIds',package['assignedStaffIds']))==sorted(package['assignedStaffIds']))


def process(root, transport=cloud, now=None, usernames=None):
    now = int(time.time()*1000) if now is None else now
    secret = os.environ.get('BRIDGE_SECRET','')
    # Keep slow HTTPS outside the short event/status lock.
    with PUBLISH_LOCK:
        for path in sorted((Path(root)/'events').glob('evt_*.json')):
            try:
                with LOCK:
                    doc = json.loads(path.read_text(encoding='utf-8'))
                if not isinstance(doc,dict) or not all(key in doc for key in ('state','package','source','eventId')):
                    continue
            except (OSError,ValueError):
                continue  # Preserve a damaged record for review without blocking other orders.
            if doc['state']!='queued':
                continue
            package = doc['package']
            try:
                if now-_captured(package['sourceCapturedAt'])>=300000 or _day(now)!=_day(_captured(package['sourceCapturedAt'])):
                    doc.update(state='hold',message='Snapshot expired before publication. Review the current order again.')
                elif usernames is not None and any(name not in usernames for name in package['assignedStaffIds']):
                    doc.update(state='hold',message='Assigned pharmacy account no longer exists; review assignments.')
                elif len(secret)<32:
                    doc['message']='Queued: BRIDGE_SECRET is not configured in the pharmacy server process'
                else:
                    endpoint='/bridge/packages/'+package['packageId']
                    try:
                        result = transport(endpoint,secret,package)
                    except AutoError as error:
                        if error.status!=409:
                            raise
                        # A lost PUT response must not create another revision or acknowledgement.
                        result = transport(endpoint,secret)
                    if not _matches(package,result):
                        doc.update(state='hold',message='Cloudflare package differs; workstation review is required')
                    else:
                        publication = {'input':package,'confirmed':True,'published':result['package']}
                        _write(Path(root)/'published'/package['packageId']/(str(package['revision'])+'.json'),publication)
                        doc.update(state='published',message='Published to mobile preparation. ArcusAir allocation result is not verified.')
            except AutoError as error:
                doc['message']=f'Queued: Cloudflare HTTP {error.status}; automatic retry pending'
                if error.status in (400,404,409,410):
                    doc['state']='hold'
            except (OSError, ValueError, KeyError, TypeError):
                doc['message']='Queued: publication unavailable; automatic retry pending'
            with LOCK:
                _write(path,doc)


def start(root, load_users):
    global _thread
    with LOCK:
        if _thread and _thread.is_alive():
            return
        def run():
            while True:
                try:
                    process(root,usernames=load_users())
                except Exception:
                    pass  # Durable events remain; never log package data or secrets.
                WAKE.wait(30)
                WAKE.clear()
        _thread = threading.Thread(target=run,name='mobile-preparation-publisher',daemon=True)
        _thread.start()
