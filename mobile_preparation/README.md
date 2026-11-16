# BKN mobile preparation pilot

This separate Worker is configured for:

- URL: https://bkn-mobile-preparation.bknpharmacy555-fa7.workers.dev/
- D1 binding: `bknmobile`
- D1 ID: `f2ddf86e-952e-4694-850e-1eda6760d7ea`

No inbound tunnel or connection to the pharmacy server is needed. A trusted workstation sends explicit minimal packages over outbound HTTPS and collects preparation acknowledgements. Existing desktop preparation remains available.

This is a **code-only snapshot and acknowledgement pilot**, not a clinical dispensing workflow. The current Paperless Checker snapshot contains medicine codes and checked flags, not quantities or instructions. Do not use it as the sole source for preparing medicines. Explicit current-order export is available in BKNPharmacyPortal's integrated Paperless review page; publishing remains an operator action. Clinical reconciliation into pharmacy-server orders is not implemented. Start with synthetic orders.

## 1. Prepare a local working copy

Use PowerShell on the pharmacy server PC. Keep the source on this share, but run npm from a local copy to avoid Windows UNC/npm issues:

```powershell
$pilot = Join-Path $env:USERPROFILE 'bkn-mobile-preparation-pilot'
New-Item -ItemType Directory -Force $pilot | Out-Null
robocopy '\\10.134.10.70\Pharmacy\EXT\mobile_preparation' $pilot /E /XD node_modules .wrangler private __pycache__ /XF '.dev.vars*' '.env*'
Set-Location $pilot
npm ci --ignore-scripts
node --test test/worker.test.mjs
python -m unittest discover -s test -p test_bridge.py
```

Robocopy exit codes 0–7 normally indicate success. This copy command does not remove destination files. Node 24 is used for the SQLite-backed tests; Node's experimental SQLite warning is expected on some releases.

## 2. Authenticate and initialize your existing D1

```powershell
npx wrangler login
npx wrangler d1 migrations apply bknmobile --local
npx wrangler deploy --dry-run
```

The preceding commands do not deploy the app. When ready to initialize the Cloudflare database, run:

```powershell
npx wrangler d1 migrations apply bknmobile --remote
```

This creates pilot tables in your existing D1 database. It does not modify the hospital database. Confirm you selected the intended Cloudflare account. Wrangler accepts the configured binding for migration commands; see [D1 commands](https://developers.cloudflare.com/d1/wrangler-commands/).

## 3. Create the private bridge secret and deploy

Generate a random secret in a password manager (at least 32 characters; preferably 64 hexadecimal characters). Save it securely. Run:

```powershell
npx wrangler secret put BRIDGE_SECRET
npx wrangler deploy
```

Paste the secret into Wrangler's prompt. Never put it in the browser, source code, screenshots, chat, or Git. Deployment replaces the code currently running under `bkn-mobile-preparation`, and publishes the static phone UI together with the Worker. The D1 binding is already configured. No Pages project or paid custom domain is required. Keep the account on the Free plan and monitor usage; availability remains subject to provider quotas. See [Worker asset bindings](https://developers.cloudflare.com/workers/static-assets/binding/).

Check:

```powershell
Invoke-RestMethod 'https://bkn-mobile-preparation.bknpharmacy555-fa7.workers.dev/api/health'
```

Health confirms the Worker is reachable; successful pairing additionally confirms D1/schema and bridge configuration.

## 4. Register a staff phone once using an existing account

Run `bridge.py` preferably **on the pharmacy server PC**, where `http://127.0.0.1:8765` is the hospital service. It defaults to loopback for pharmacy credentials and refuses redirects. The phone never receives the pharmacy password or session token.

To explicitly use the hospital address shown in the server console, set this in the same PowerShell window before running the updated helper:

```powershell
$env:PHARMACY_SERVER_URL = 'http://10.134.110.81:8765'
python .\bridge.py
```

Only loopback and this specific hospital address are accepted. Hospital requests bypass system proxies; Cloudflare requests keep normal proxy behavior. Use the hospital IP only from a trusted hospital workstation on the hospital network: the existing hospital endpoint uses HTTP. The server must stay running. A connection refusal is different from HTTP 401: refusal means the service was unreachable; HTTP 401 during login means the account credentials were rejected.

Open **PowerShell / Windows Terminal**, not the VS Code Output pane, and run the updated helper from your local working copy:

```powershell
Set-Location "$env:USERPROFILE\bkn-mobile-preparation-pilot"
python .\bridge.py
```

Running without arguments starts interactive registration: enter the phone registration code, the matching Cloudflare bridge secret (if not already set in this terminal), then your pharmacy username and password. Password and secret typing shows **no characters, dots, or stars**; type and press Enter. Do not double-click the Python file, since its window can close when finished. If you copied this project earlier, copy the updated `bridge.py` from the share into that local folder first.

If the helper pauses after **Checking pharmacy account**, confirm you are on the pharmacy server PC and its service is running at `http://127.0.0.1:8765`. If it pauses after **Approving phone through Cloudflare**, the workstation needs outbound HTTPS internet access. Each request has a 25-second timeout. If you receive an error, share the error text only, without passwords or bridge secrets.

Set the matching secret in this trusted operator PowerShell session without putting it in command history:

```powershell
$bridgeInput = Read-Host 'Bridge secret' -AsSecureString
$env:BRIDGE_SECRET = [System.Net.NetworkCredential]::new('', $bridgeInput).Password
```

1. On the phone, open the Worker HTTPS URL and press **Register this phone**.
2. On the trusted workstation, run `python bridge.py approve ABCDEF123456` using the displayed code.
3. Enter the staff member's existing pharmacy username and password at the prompts.
4. On the phone, press **Check approval**. Verify the displayed username.

Registration codes expire after 10 minutes. Approved phones receive a random device credential in a Secure, HttpOnly cookie for **90 days**. Opening the site with a still-valid registration renews its expiry to 90 days from that visit, with database renewal at most once per day. Expired or revoked devices cannot renew. No daily pairing or hospital login is needed after registration. Order packages still expire at Bangkok midnight. Password change requirements are respected during registration. New staff accounts and password changes remain in the hospital application; no password database is copied to Cloudflare.

Use the same browser on iPhone or Android. Normal Safari/Chrome browser cookie support is used, not MAC addresses, IMEI, or fingerprinting. Private browsing, deleting browser data, browser storage eviction, switching browsers, or 90 days without a renewing visit requires registration again. Closing the tab or passing midnight does not revoke a phone. **Forget this phone** deliberately revokes it and requires fresh approval. Do not use that button just to close the page.

After approval, a metadata record is saved on the workstation under `private/registered-devices`. The phone credential is generated by the Worker only when the phone claims approval; neither the helper nor its registry receives that credential or its hash. The registry is an operator record in the helper directory, not a change to the pharmacy application's user database. An interrupted approval response or a failure before the phone receives its cookie requires restarting registration.

To refresh the local device registry or revoke a lost phone, set `BRIDGE_SECRET` in the operator environment as above and run:

```powershell
python bridge.py devices
python bridge.py revoke-device dev_REPLACE_WITH_DEVICE_ID_FROM_LIST
# To revoke every phone for a staff member:
python bridge.py revoke-staff USERNAME
```

These commands verify an existing editor/admin account before accessing the device registry. The list contains device IDs, usernames, timestamps, and revocation status, never credentials. Revocation is enforced by Cloudflare on subsequent requests and prevents renewal. Registrations already approved but not yet claimed are cancelled too. Revocation does not erase information a user has already seen on screen.

**Pilot operational limitation:** the workstation helper holds a privileged shared bridge secret. Only trusted operators may run it; do not distribute it to staff phones or untrusted PCs. The helper verifies hospital accounts, but the Worker itself trusts the bridge's staff assertions. There is no automatic disabled-account or password-change synchronization. When removing a hospital account, immediately revoke its phones with `python bridge.py revoke-staff USERNAME`; otherwise an active registration can continue renewing. Automated service operation, separate bridge credential scopes, and account lifecycle synchronization are future integration work. The pharmacy server need not stay online for an already registered phone to read existing Cloudflare packages and submit acknowledgements.

## 5. Publish a synthetic order

Create a fresh package in the ignored `private` directory:

```powershell
New-Item -ItemType Directory -Force private | Out-Null
$package = @{
  schemaVersion = 1
  packageId = 'pkg_' + [guid]::NewGuid().ToString('N')
  revision = 1
  orderNumber = 'I-MOBILE-TEST-001'
  sourceCapturedAt = [DateTime]::UtcNow.ToString('o')
  assignedStaffIds = @('YOUR_EXISTING_USERNAME')
  medicineRows = @(
    @{ rowId = '1'; code = 'TEST-MED-001'; sourceChecked = $false }
    @{ rowId = '2'; code = 'TEST-MED-002'; sourceChecked = $true }
  )
}
$package | ConvertTo-Json -Depth 6 | Set-Content private/test-package.json -Encoding utf8
python bridge.py publish private/test-package.json
```

Publishing verifies an existing editor/admin/super-admin account. Replace only the assigned username for this test. Encode `I-MOBILE-TEST-001` in a test barcode or QR code and scan it with the phone's rear camera. Camera permission requires HTTPS. If unavailable, expand **Camera unavailable?** and type the exact number. Only assigned orders can be retrieved; there is no order browsing endpoint.

Snapshots must be captured within five minutes of publishing, with 1–40 assigned staff accounts per package. Updates require a higher revision of the same package and order; row IDs must be unique even when medicine codes repeat. A new day requires a new package ID and fresh snapshot. Order access expires at Bangkok midnight, independently of the cleanup schedule and the device's 90-day registration. The scheduled job at 17:00 UTC deletes expired package content and only expired device registrations; uncollected submissions are retained for review. D1 backups/provider retention are separate from application deletion.

Only these fields may be exported: package identity/revision, order number, capture timestamp, explicit staff assignments, and medicine `{rowId, code, sourceChecked}` rows. No patient name, HN, demographics, notes, or full order payload. Field allowlists do not detect patient information embedded into a code; source data selection remains the trusted publisher's responsibility.

## 6. Collect acknowledgements for review

After phone submission, run on the trusted workstation:

```powershell
python bridge.py collect
```

Each submission is saved atomically to `private/inbox` before an external receipt is marked. Cursor advancement follows the receipt; interrupted runs retry safely. This is a local review inbox, **not an import into dispensing records**. The phone reports external receipt only. Do not remove inbox files without reconciling them. Protect this directory with Windows access permissions and backups.

The reviewer must compare staff identity, order/package revision, current order status, and duplicate processing against the hospital source before applying any clinical action. Those reconciliation controls need integration before real preparation use. No such action is performed automatically here.

## 7. Export the current Paperless Checker order

For the automatic First Check workflow, use section 9 below. This section remains an optional manual export path.

Use your existing **BKNPharmacyPortal extension** at `\\10.134.10.70\Pharmacy\EXT\BKNPharmacyPortal`. Mobile export is integrated under `src/features/automate`; no separate Arcus Toolkit/Automate extension is required. In Chrome's extension manager, reload BKNPharmacyPortal, then reload the ArcusAir tab and reopen the Paperless review page. If the installed extension is loaded from a local copy, update that copy from the merged Portal project first, preserving any local changes. The changes do not require redeploying the Cloudflare Worker.

1. Open Paperless Checker on the dispense workbench and scan the order as usual. Leave the checker idle; do not finalize/dispense the order as part of this export.
2. Open the existing Paperless Checker review page and select that ArcusAir tab.
3. Under **Send an order snapshot to mobile preparation**, enter `IPD_Mobile` (or other exact usernames, comma separated).
4. Click **Export current mobile package** and confirm the displayed order, revision, and assignees.
5. Save the downloaded `mobile-order-package.json`. It contains only allowlisted current-order fields; archived sessions and review logs cannot be exported as mobile packages.
6. In the local pilot directory, with `BRIDGE_SECRET` and `PHARMACY_SERVER_URL` set, run within five minutes:

```powershell
python .\bridge.py publish "$env:USERPROFILE\Downloads\mobile-order-package.json"
```

Check the actual download filename: Chrome may append `(1)` if an older file exists. Publish the file you just downloaded. Refresh/export again if it is older than five minutes. Publishing verifies an editor/admin pharmacy account; the phone's assignee can be a different account.

The exporter validates that the selected checker still references the same current DOM order and medicine rows. It blocks busy/finalizing or unavailable checkers. Within this extension browser profile, the same daily order reuses its package ID and advances revision; the next Bangkok day gets a new ID. Repeated medicine codes remain separate rows. Use one exporting workstation/profile per order: different profiles do not share revision state, and conflicting packages are deliberately unavailable to phones until reviewed. No background upload is performed and no cloud secret is stored in the extension.

## 8. Open the workstation review report

Refresh the local helper files from the share, including `workstation_review.py`, before using this feature. Future publishes record a local draft before sending and mark it confirmed only after a matching Cloudflare response. Preserve the `private/published` directory beside the inbox. Old pilot packages published before this feature have no local publication record and will appear on HOLD.

```powershell
python .\bridge.py collect
python .\bridge.py review
```

`review` opens `private/review.html` in the workstation browser. It needs no bridge secret or hospital login because it only reads locally protected files; `collect` still requires the secret. The page shows order, revision, staff, medicine codes, and review guidance. Missing/unconfirmed source packages, newer local revisions, unassigned staff, and expired daily packages are flagged **HOLD**. A matching snapshot still requires verification against the current hospital order. The report has no live ArcusAir connection and does not track changes made on other publishing workstations. Rerun the command to refresh the report; its timestamps and checks are fixed at generation time. It does not mark submissions accepted or update dispensing records.

Use `python .\bridge.py review --no-open` to generate the report without launching a browser. Clinical approval and automatic collection remain separate integration work. Automatic First Check publishing is described next.

## 9. Automatic packages when First Check Allocate is clicked

In BKNPharmacyPortal, **First Check** plus a click on the enabled `#allocatedispense` button now captures the visible order details before Angular can remove them. This is the agreed completion trigger. It does not observe or prove a successful ArcusAir allocation response. The packet records `sourceEvent: first_check_allocate_clicked`; the phone explicitly shows that barcode verification and allocation success are unverified. No ArcusAir allocation or dispensing buttons are clicked by this integration.

### One-time update

1. Refresh the local `mobile_preparation` working copy from the share as described above.
2. Run `npx wrangler deploy` from that local folder. This update adds the source-event field and an authenticated read endpoint for recovery after an interrupted upload. There is **no new D1 migration** for this stage. Keep the existing Cloudflare secret.
3. At a suitable time, stop the old pharmacy server and start the updated server with the launcher below. Do not start a second server on port 8765.

```powershell
& '\\10.134.10.70\Pharmacy\EXT\pharmacy_server\start-mobile-server.ps1'
```

The first run prompts for the existing Cloudflare `BRIDGE_SECRET`. It saves a Windows-DPAPI-encrypted copy under `%LOCALAPPDATA%\BKNPharmacy\mobile-bridge-secret.dpapi`, outside the repository. Future runs by the same Windows user on the same PC load it without prompting. Use `-ResetSecret` when rotating the secret. The launcher passes it only to the pharmacy server process and restores the previous operator environment on exit. No secret is saved in the extension.

If PowerShell policy prevents running scripts, use your organization's approved script-running method or start the server with the existing environment setup instead:

```powershell
$bridgeInput = Read-Host 'Existing Cloudflare bridge secret' -AsSecureString
$env:BRIDGE_SECRET = [System.Net.NetworkCredential]::new('', $bridgeInput).Password
$env:BKN_MOBILE_ASSIGNED_STAFF = 'IPD_Mobile'
python '\\10.134.10.70\Pharmacy\EXT\pharmacy_server\bkn_ks_server.py'
```

`IPD_Mobile` is the default assignee and must exist in the pharmacy-server account list. The launcher accepts `-AssignedStaff 'IPD_Mobile,OTHER_USERNAME'` for explicitly assigned users. Existing registered phones still need assignment to retrieve a package.

4. Reload **BKNPharmacyPortal**, refresh the ArcusAir tab and reopen Paperless Checker. No separate extension is required.

### Daily use

1. Choose **First Check**, open and review the current prescription as usual.
2. Click its **Allocate** button (`#allocatedispense`). Do not allocate a real order solely to test this integration; start with a suitable approved test workflow.
3. The checker displays **saving**, **queued**, or **published** under its message. Only a confirmed Cloudflare response produces “Published to mobile preparation.”
4. Staff on the registered `IPD_Mobile` browser scan that order number to retrieve the package. No JSON export, package file creation, or `bridge.py publish` command is needed.

Cancelled rows, missing codes, ambiguous details, disabled buttons, Second Check mode, and a stopped checker do not trigger publication. Repeated codes remain separate rows. Rapid duplicate clicks are suppressed; the server also deduplicates identical daily order content and assignments. Changed rows create a new revision. Do not mix automatic and manual publishing for the same daily order: they have separate package identities and duplicate orders deliberately fail lookup until reviewed.

### Delivery and review limits

The Portal persists minimal events in a browser outbox before sending them to `http://10.134.110.81:8765/api/mobile-preparation/auto`. It retries once per minute if the hospital server is unreachable. The server uses the existing trusted-extension/LAN write policy and saves events under `data/mobile-preparation-auto` before acknowledging receipt. A background thread retries outbound HTTPS publication every 30 seconds and resumes queued records on server restart. The pharmacy server needs internet access and must stay running for these automatic publishes.

Snapshots older than five minutes are never silently refreshed or published: server records go to HOLD; expired browser-only events remain in the bounded 100-event outbox for review. The server reuses a persisted package ID and revision when recovering an interrupted response. Cloudflare revisions or assignments that differ go to HOLD rather than being overwritten. Queue status is not proof that the mobile package exists. Status polling runs for about 90 seconds in the open checker; after closing it, server delivery can continue independently. The server queue is not an ArcusAir live order feed and does not automatically cancel a package when a hospital order changes later.

Collected acknowledgements remain a separate review workflow. Automatic publication history is on the pharmacy server rather than in the manual helper's local history. Match it using:

```powershell
python .\bridge.py collect
python .\bridge.py review --published-dir '\\10.134.10.70\Pharmacy\EXT\pharmacy_server\data\mobile-preparation-auto\published'
```

The reviewer still checks the current hospital order and clinical details. This integration does not mark orders dispensed or automatically import acknowledgements into clinical records.

When done with the operator session:

```powershell
Remove-Item Env:BRIDGE_SECRET
```

## Checks and implementation notes

### Upgrade an already deployed daily-pairing pilot

Refresh your local working copy first. From the local pilot directory, run:

```powershell
robocopy '\\10.134.10.70\Pharmacy\EXT\mobile_preparation' . /E /XD node_modules .wrangler private __pycache__ /XF '.dev.vars*' '.env*'
npm ci --ignore-scripts
npx wrangler d1 migrations apply bknmobile --remote
npx wrangler deploy
```

Migration `0002_registered_devices.sql` adds device metadata and invalidates old daily sessions and pending pairing codes. **Each existing phone needs one fresh registration after upgrading.** It preserves packages and submissions. Apply the migration before deploying the new Worker; perform the two steps together, since the old Worker cannot create the new persistent registrations. Your existing `BRIDGE_SECRET` remains in use. No live deployment or remote migration is performed by local tests.

`node --test test/worker.test.mjs` exercises the actual migration SQL through SQLite with a D1-compatible adapter. It covers assignment isolation, minimal schemas, Bangkok expiry, stale revisions/assignment replacement, duplicate/concurrent submissions, revocation, limits, and retention. Python tests cover download failure recovery and unsafe submission identifiers. These do not replace a deployed Cloudflare smoke test or a real phone camera test.

Camera decoding uses vendored `@zxing/browser` 0.1.5, distributed under the MIT license; attribution is in `public/scanner-LICENSE.txt`. No third-party CDN request is needed for scanning. Passwords are never exported. Phone cookies are Secure, HttpOnly and SameSite=Strict; responses use no-store, same-origin controls, a restrictive CSP and no third-party analytics. The app does not intentionally persist order snapshots for offline use; unresolved submission metadata is retained in the current browser tab's sessionStorage for safe retries.
