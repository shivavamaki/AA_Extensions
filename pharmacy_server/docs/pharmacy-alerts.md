# BKN Pharmacy LINE Alert Center

23 December 2026

Alert Center is an internal, authenticated operator page that sends manual text messages to the approved LINE group using the LINE Messaging API. Staff receive and acknowledge alerts in LINE. The former mobile receiver, browser push registrations and automatic IV alert delivery are retired. Existing IV clinical monitoring and historical alert records remain available under their normal retention policy.

## Structure

- `pharmacy_alerts.py` stores manual LINE text, priority, operator, durable group delivery job and acknowledgement history. On startup it revokes old web registrations and automatically cancels queued web or IV notification jobs.
- `pharmacy_alert_line.py` handles stateless LINE access tokens, quota checks, message delivery and retry keys. It uses one push request with the manual message and acknowledgement card; the quota is charged per recipient.
- `pharmacy_alert_relay.py` polls the private LINE acknowledgement bridge. No staff accounts, hospital alert contents or device records are exported through this bridge.
- `pharmacy_alert_https.py` optionally provides a restricted internal HTTPS management interface.
- `www/static/pharmacy-alerts/` contains the operator-only composer, quota display and history. The retirement service worker unregisters the previous receiver on existing browsers.
- `../mobile_alert_gateway/` hosts the signed LINE webhook, group pairing and acknowledgement relay.

## API

The alert endpoints require an authenticated editor, admin or super admin session. The administrator test requires an admin role. The old receiver and automatic routing endpoints are retired, returning HTTP 410 for authorized clients.

| Route under `/api/pharmacy-alerts` | Action |
| --- | --- |
| GET base path | Current LINE quota, group size and sent alert history |
| POST `/send` | Queue `{text, severity, eventKey}` with 1–1,000 text characters |
| POST `/line-test` | Queue a predefined LINE connection test (`{eventKey}`) |

The queue uses a stable LINE retry UUID and rejects repeated event keys with changed message content. LINE acceptance and human acknowledgement are tracked separately. There is no automatic IV trigger or receiver inbox endpoint. Manual text can be shared with the whole linked group; operators must keep patient-identifying details in the clinical systems.

## Configuration

The BKN Pharmacy Alert OA is `@006qkmvl`. The LINE group and channel credentials are saved locally under `%LOCALAPPDATA%/BKNPharmacy/alerts` using Windows DPAPI for secrets. The server issues short-lived stateless access tokens as needed. `configure-line-alert.ps1 -Pair` provides a manual re-pairing procedure. The private gateway bridge uses its separate DPAPI-protected secret. Do not save secrets in the source share.

The free-plan quota is 300 recipient messages per month. A group of 25 recipients costs approximately 25 messages per alert. The server checks the provider quota and group membership before each push. The operator dashboard displays actual usage and remaining alerts.

The existing gateway at `https://bkn-mobile-alert-gateway.bknpharmacy555-fa7.workers.dev` now supports only LINE webhooks and the private bridge. Deploy migration `0003_retire_mobile_receivers.sql` to revoke the earlier gateway phone registrations. Former public app/API paths return HTTP 410. The old mobile service worker unregisters itself when updated. LINE mention-only replies and acknowledgement buttons continue through the signed webhook.

## Verification

Run `python -m unittest discover -s pharmacy_server -p test_pharmacy_alert*.py -v` from the repository root. Run `npm test` in the gateway checkout. Restart the pharmacy server at a planned maintenance moment and open `/pharmacy-alerts`. Sign in as an editor or administrator and check the live quota and text composer. A deliberate test send consumes group quota.

[Operator user manual](alert-center-user-guide.md)
