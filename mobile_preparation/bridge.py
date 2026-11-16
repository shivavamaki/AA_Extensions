"""Trusted workstation helper. Pharmacy passwords stay on the hospital network."""
import argparse
import getpass
import json
import os
from pathlib import Path
import re
import sys
import urllib.error
import urllib.request

WORKER = 'https://bkn-mobile-preparation.bknpharmacy555-fa7.workers.dev'
HOSPITAL = 'http://127.0.0.1:8765'
HOSPITAL_ADDRESSES = (HOSPITAL, 'http://10.134.110.81:8765')
REGISTRY = Path(__file__).parent / 'private' / 'registered-devices'


def save_device(device):
    device_id = device.get('deviceId', device.get('device_id', ''))
    if not re.fullmatch(r'dev_[a-f0-9]{32}', device_id):
        raise RuntimeError('Invalid device record; update the deployed Worker first')
    allowed = {'deviceId', 'staffId', 'approvedAt', 'state', 'device_id', 'staff_id',
               'registered_at', 'last_seen_at', 'expires_at', 'revoked'}
    REGISTRY.mkdir(parents=True, exist_ok=True)
    atomic_json(REGISTRY / (device_id + '.json'), {key:value for key,value in device.items() if key in allowed})


def refresh_devices(secret):
    cursor = ''
    devices = []
    while True:
        result = request(WORKER, '/bridge/devices' + ('?after=' + cursor if cursor else ''), token=secret)
        page = result['devices']
        for device in page:
            save_device(device)
        devices.extend(page)
        if not page:
            return devices
        next_cursor = page[-1]['device_id']
        if next_cursor <= cursor:
            raise RuntimeError('Invalid device cursor')
        cursor = next_cursor


def hospital_address():
    address = os.environ.get('PHARMACY_SERVER_URL', HOSPITAL).rstrip('/')
    if address not in HOSPITAL_ADDRESSES:
        raise RuntimeError('PHARMACY_SERVER_URL must be http://127.0.0.1:8765 or http://10.134.110.81:8765')
    return address


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise RuntimeError('Redirect refused; check the service address')


def request(base, path, data=None, token=None, method=None):
    headers = {'Content-Type': 'application/json', 'Accept': 'application/json',
               'User-Agent': 'BKN-Mobile-Bridge/0.2'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    req = urllib.request.Request(base + path, headers=headers,
                                 data=None if data is None else json.dumps(data).encode(), method=method)
    try:
        handlers = [NoRedirect()]
        if base in HOSPITAL_ADDRESSES:
            handlers.append(urllib.request.ProxyHandler({}))
        with urllib.request.build_opener(*handlers).open(req, timeout=25) as response:
            raw = response.read(1048577)
            if len(raw) > 1048576:
                raise RuntimeError('Response too large')
            return json.loads(raw)
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f'Service refused the request (HTTP {exc.code})') from None


def atomic_json(path, value):
    temporary = path.with_suffix('.tmp')
    with temporary.open('w', encoding='utf-8') as stream:
        json.dump(value, stream, ensure_ascii=False, indent=2)
        stream.flush()
        os.fsync(stream.fileno())
    os.replace(temporary, path)


def minimal_package(package):
    allowed = {'schemaVersion', 'packageId', 'revision', 'orderNumber',
               'sourceCapturedAt', 'medicineRows', 'assignedStaffIds'}
    if not isinstance(package, dict) or set(package) != allowed:
        raise RuntimeError('Only the minimal checker package fields may leave the hospital')
    rows = package.get('medicineRows')
    if not isinstance(rows, list) or not 1 <= len(rows) <= 200:
        raise RuntimeError('Invalid checker rows')
    for row in rows:
        if not isinstance(row, dict) or set(row) != {'rowId', 'code', 'sourceChecked'}:
            raise RuntimeError('Extra row fields refused before upload')
    if not re.fullmatch(r'pkg_[a-f0-9]{32}', package.get('packageId', '')):
        raise RuntimeError('Invalid package ID')
    return package


def collect(secret, directory):
    """Receipt is sent only after each submission is durably saved locally."""
    directory.mkdir(parents=True, exist_ok=True)
    cursor_file = directory / 'cursor.json'
    cursor = json.loads(cursor_file.read_text()) if cursor_file.exists() else 0
    if type(cursor) is not int or cursor < 0:
        raise RuntimeError('Invalid local cursor')
    count = 0
    while True:
        result = request(WORKER, f'/bridge/submissions?cursor={cursor}', token=secret)
        rows = result['rows']
        if not rows:
            break
        for row in rows:
            if not re.fullmatch(r'sub_[a-f0-9]{32}', row.get('id', '')) or type(row.get('seq')) is not int or row['seq'] <= cursor:
                raise RuntimeError('Invalid submission feed; cursor unchanged')
            target = directory / (row['id'] + '.json')
            if target.exists():
                prior = json.loads(target.read_text(encoding='utf-8'))
                keys = ('id', 'seq', 'package_id', 'revision', 'staff_id', 'received_at')
                if any(prior.get(key) != row.get(key) for key in keys):
                    raise RuntimeError('Local submission conflicts with server; review manually')
            else:
                atomic_json(target, row)
            request(WORKER, '/bridge/submissions/' + row['id'] + '/receipt', {}, secret)
            cursor = row['seq']
            atomic_json(cursor_file, cursor)
            count += 1
    print(f'{count} submissions saved for internal review. No dispensing records changed.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    approve = commands.add_parser('approve', help='Verify your existing pharmacy account and approve your phone')
    approve.add_argument('code', nargs='?', help='12-character phone code; prompted when omitted')
    publish = commands.add_parser('publish', help='Publish an explicitly prepared minimal JSON snapshot (pilot)')
    publish.add_argument('file', type=Path)
    collect_command = commands.add_parser('collect', help='Save receipts to a local review inbox; no clinical import')
    collect_command.add_argument('--inbox', type=Path, default=Path(__file__).parent / 'private' / 'inbox')
    review_command = commands.add_parser('review', help='Open a read-only local report matching receipts to published snapshots')
    review_command.add_argument('--no-open', action='store_true')
    review_command.add_argument('--published-dir', type=Path, help='Hospital auto-publisher published directory for receipt matching')
    revoke = commands.add_parser('revoke-staff', help='Immediately revoke all phone sessions for a username')
    revoke.add_argument('username')
    commands.add_parser('devices', help='List registered devices and refresh the local registry')
    revoke_device = commands.add_parser('revoke-device', help='Revoke one lost or retired phone')
    revoke_device.add_argument('device_id')
    args = parser.parse_args(sys.argv[1:] or ['approve'])
    print('BKN mobile preparation - trusted workstation helper', flush=True)
    if args.command == 'review':
        from workstation_review import generate
        report = generate(Path(__file__).parent / 'private', published_root=args.published_dir)
        print(f'Read-only review report: {report}')
        if not args.no_open:
            import webbrowser
            webbrowser.open(report.resolve().as_uri())
        return
    if args.command == 'approve':
        print('Open the mobile site and select Register this phone. Run this helper in a PowerShell terminal.', flush=True)
        args.code = (args.code or input('Phone pairing code: ')).strip().upper()
        if not re.fullmatch('[A-F0-9]{12}', args.code):
            raise RuntimeError('Use the 12-character code shown on your phone')
    secret = os.environ.get('BRIDGE_SECRET', '')
    if not secret and args.command == 'approve':
        print('Enter the same bridge secret configured in Cloudflare. Typing is hidden; press Enter when finished.', flush=True)
        secret = getpass.getpass('Bridge secret: ')
    if len(secret) < 32:
        raise RuntimeError('Set BRIDGE_SECRET in this trusted workstation environment first')
    if args.command == 'collect':
        collect(secret, args.inbox)
        return
    hospital = hospital_address()
    # Use only the explicit trusted hospital address. Never send its password to Cloudflare.
    username = input('Pharmacy username: ').strip()
    print('Password typing is hidden (no dots or stars). Type your pharmacy password and press Enter.', flush=True)
    password = getpass.getpass('Pharmacy password: ')
    print(f'Checking pharmacy account at {hospital} (timeout: 25 seconds)...', flush=True)
    login = request(hospital, '/api/auth/login', {'username': username, 'password': password})
    password = None
    token = login['token']
    try:
        if login.get('mustChangePw'):
            raise RuntimeError('Change your password in the pharmacy application first')
        verified = request(hospital, '/api/auth/me', token=token)
        if verified.get('username') != username:
            raise RuntimeError('Account identity did not match')
        if args.command == 'approve':
            print('Account verified. Approving phone through Cloudflare (timeout: 25 seconds)...', flush=True)
            result = request(WORKER, '/bridge/pairings/approve', {'code': args.code.upper(), 'staffId': verified['username']}, secret)
            save_device(result)
            print('Phone approved for renewable 90-day registration. Order packages still expire daily.')
            print('On your phone, select Check approval.')
        else:
            if verified.get('role') not in ('super_admin', 'admin', 'editor'):
                raise RuntimeError('An editor or administrator must publish or revoke staff sessions')
            if args.command == 'revoke-staff':
                request(WORKER, '/bridge/staff/revoke', {'staffId': args.username}, secret)
                print('Phone sessions revoked.')
                refresh_devices(secret)
            elif args.command == 'devices':
                for device in refresh_devices(secret):
                    print(f"{device['device_id']}  {device['staff_id']}  revoked={device['revoked']}  expires(epoch ms)={device['expires_at']}")
            elif args.command == 'revoke-device':
                if not re.fullmatch(r'dev_[a-f0-9]{32}', args.device_id):
                    raise RuntimeError('Use a device ID from the devices command')
                request(WORKER, '/bridge/devices/' + args.device_id + '/revoke', {}, secret)
                print('Device revoked. It cannot renew or access order packages.')
                refresh_devices(secret)
            else:
                if args.file.stat().st_size > 65536:
                    raise RuntimeError('Package too large')
                package = minimal_package(json.loads(args.file.read_text(encoding='utf-8-sig')))
                from workstation_review import save_publication
                published_root = Path(__file__).parent / 'private' / 'published'
                save_publication(published_root, package)
                result = request(WORKER, '/bridge/packages/' + package['packageId'], package, secret, 'PUT')
                save_publication(published_root, package, result['package'])
                print('Daily assigned order snapshot published.')
    finally:
        try:
            request(hospital, '/api/auth/logout', {}, token)
        except Exception:
            print('Could not close workstation session; it will expire automatically.', file=sys.stderr)


if __name__ == '__main__':
    try:
        main()
    except (EOFError, KeyboardInterrupt):
        print('\nStopped. Run python bridge.py in a PowerShell terminal so you can answer the prompts.', file=sys.stderr)
        sys.exit(1)
    except (RuntimeError, OSError, ValueError, KeyError) as error:
        print(f'Not completed: {error}', file=sys.stderr)
        sys.exit(1)
