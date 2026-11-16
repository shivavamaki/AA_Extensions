"""Local, read-only receipt review. Does not change hospital or Cloudflare records."""
from datetime import datetime, timezone, timedelta
from html import escape
import json
import os
from pathlib import Path
import re


def atomic(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix('.tmp')
    with temporary.open('w', encoding='utf-8') as stream:
        stream.write(text)
        stream.flush()
        os.fsync(stream.fileno())
    os.replace(temporary, path)


def save_publication(root, package, published=None):
    package_id, revision = package.get('packageId', ''), package.get('revision')
    if not re.fullmatch(r'pkg_[a-f0-9]{32}', package_id) or type(revision) is not int or revision < 1:
        raise RuntimeError('Invalid publication identity')
    target = Path(root) / package_id / f'{revision}.json'
    if target.exists():
        prior = json.loads(target.read_text(encoding='utf-8'))
        if prior.get('input') != package:
            raise RuntimeError('This revision already has different local content. Export a newer revision.')
        if published is None:
            return
    if published is not None:
        capture_ms = lambda value: int(datetime.fromisoformat(value.replace('Z','+00:00')).timestamp()*1000)
        if (any(published.get(key) != package.get(key) for key in ('packageId', 'revision', 'orderNumber', 'medicineRows')) or
                capture_ms(published['sourceCapturedAt']) != capture_ms(package['sourceCapturedAt'])):
            raise RuntimeError('Published response did not match local package. Keep the draft for review.')
    atomic(target, json.dumps({'input':package, 'confirmed':published is not None, 'published':published}, ensure_ascii=False, indent=2))


def assess(receipt, published_root, now):
    package_id = receipt.get('package_id', '')
    revision = receipt.get('revision')
    if not re.fullmatch(r'pkg_[a-f0-9]{32}', package_id) or type(revision) is not int or revision<1:
        return 'HOLD: invalid receipt identity', None
    directory = Path(published_root) / package_id
    try:
        revisions = [int(path.stem) for path in directory.glob('*.json') if path.stem.isdigit()]
        record = json.loads((directory / f'{revision}.json').read_text(encoding='utf-8'))
        package = record['input']
        if max(revisions) != revision:
            return 'HOLD: a newer local revision exists', package
        if not record.get('confirmed'):
            return 'HOLD: publication was not confirmed', package
        if receipt.get('staff_id') not in package.get('assignedStaffIds', []):
            return 'HOLD: submitting staff was not assigned', package
        valid_until = datetime.fromisoformat(record['published']['validUntil'].replace('Z','+00:00')).timestamp()*1000
        if now >= valid_until:
            return 'HOLD: daily package expired; reconcile against hospital source', package
        received = receipt.get('received_at')
        if type(received) is not int or received>=valid_until:
            return 'HOLD: receipt timestamp is invalid or expired', package
        return 'Snapshot matches; verify current hospital order before any action', package
    except (OSError, ValueError, KeyError, TypeError):
        return 'HOLD: published snapshot is missing or unreadable', None


def generate(private, now=None, published_root=None):
    private = Path(private)
    now = now if now is not None else int(datetime.now(timezone.utc).timestamp()*1000)
    rows = []
    for path in sorted((private / 'inbox').glob('sub_*.json')):
        if not re.fullmatch(r'sub_[a-f0-9]{32}', path.stem):
            continue
        try:
            receipt = json.loads(path.read_text(encoding='utf-8'))
            if receipt.get('id') != path.stem:
                raise ValueError('Receipt ID mismatch')
            status, package = assess(receipt, Path(published_root) if published_root else private / 'published', now)
            codes = ', '.join(str(row['code']) for row in (package or {}).get('medicineRows', []))
            values = [receipt['id'], (package or {}).get('orderNumber','Unknown'), str(receipt.get('revision','')),
                      str(receipt.get('staff_id','')), codes, status]
        except (OSError, ValueError, TypeError, KeyError):
            values = [path.stem, 'Unknown', '', '', '', 'HOLD: unreadable receipt']
        rows.append('<tr>' + ''.join('<td>'+escape(value)+'</td>' for value in values) + '</tr>')
    stamp = datetime.fromtimestamp(now/1000, timezone(timedelta(hours=7))).strftime('%Y-%m-%d %H:%M:%S Bangkok')
    html = '''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Mobile preparation — workstation review</title><style>body{font:15px/1.5 system-ui;background:#eef4f1;color:#18372e;margin:0;padding:24px}main{max-width:1400px;margin:auto}h1{font-size:28px}p{max-width:1000px}.notice{background:#fff4d9;padding:16px;border-radius:10px}.table{overflow:auto;background:white;border-radius:10px}table{width:100%;border-collapse:collapse}td,th{padding:14px;text-align:left;border-bottom:1px solid #dce6e0;vertical-align:top;overflow-wrap:anywhere;max-width:300px}th{background:#dfece5}footer{margin-top:18px}</style><main><h1>Mobile preparation review</h1>'''
    html += '<p>Generated '+escape(stamp)+'. '+str(len(rows))+' local receipts.</p>'
    html += '<p class="notice">Read-only local report. A mobile acknowledgement does not confirm dispensing. Compare the current hospital order, staff identity, quantity and clinical checks before acting. This report does not update ArcusAir or pharmacy records. Run the review command again to refresh expiry and revision checks.</p>'
    html += '<div class="table"><table><thead><tr>'+''.join('<th>'+label+'</th>' for label in ['Submission','Order','Revision','Staff','Medicine codes','Review guidance'])+'</tr></thead><tbody>'
    html += ''.join(rows) or '<tr><td colspan="6">No downloaded receipts. Run bridge.py collect first.</td></tr>'
    html += '</tbody></table></div><footer>Only local published snapshots and collected receipts are read. There are no external scripts or network requests.</footer></main></html>'
    target = private / 'review.html'
    atomic(target, html)
    return target
