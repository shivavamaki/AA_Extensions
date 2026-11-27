# ArcusAir session security review

The reviewed source does not guarantee that every live ArcusAir request runs under the same user's active login. The JSON API normally forwards a captured ArcusAir bearer token and user, role, and organization identifiers. Several paths can reuse that token after the original request or outside the original tab. The reviewed JSON header builder has no separate ArcusAir API-key field.

## High severity

### 1. Shared patient captures persist reusable ArcusAir credentials

The pharmacy server saves `incusToken` to the patient document and returns it from the capture endpoint for up to 96 hours under its local freshness rule. Capture records are keyed by patient and visit. HMR uses this token when browser headers are missing, including on a different workstation. The Home Med reconciliation refresh can overwrite its current context token with the saved token. ArcusAir determines whether a replayed token still works.

References: pharmacy_server/bkn_ks_server.py:2353, :5022, :5370. BKNPharmacyPortal/src/features/hmr/content-hmr.js:350. BKNPharmacyPortal/src/features/home-med/page-home-med.js:2443.

### 2. Live server fetches lack a same-user session check

Home Med, OPD Home Med, Medication Journey, and IV roster and scan accept Arcus context from the request body and reach the outbound fetch without requiring a pharmacy-server login. The hosted Home Med report API uses an opaque report ID and a shared public owner. Its background worker holds the submitted context in memory, with no attachment to the initiating user's login. ArcusAir may reject expired or revoked credentials.

References: pharmacy_server/bkn_ks_server.py:4651, :5740, :5759, :5946, :5964, :6043, :6095. pharmacy_server/report_sessions.py:108, :149.

### 3. Jasper downloads have a separate authentication path

The server's report-fetch handler issues an outbound Jasper request without checking a pharmacy login or attaching the ArcusAir bearer token. The extension's IPD Queue also uses a fixed report URL with embedded identity parameters. The upstream Jasper service's authorization behavior was not verified.

References: pharmacy_server/bkn_ks_server.py:5903. BKNPharmacyPortal/src/shared/ipd-roster.js:4. BKNPharmacyPortal/popup.js:283.

## Medium severity

### 4. Browser token cache can outlive the page state

The extension prefers headers captured from the ArcusAir page and fills missing values from Chrome session storage keyed by tab. That fallback does not validate that the stored headers belong to the currently signed-in identity. The tab-close handler clears tab registry entries only.

References: BKNPharmacyPortal/background.js:77, :698, :723, :765.

## Remediation

- Require verified current-user authorization at a common boundary for every ArcusAir and Jasper live-fetch route. Prefer direct requests from the authenticated ArcusAir tab where supported. Where proxying is necessary, bind the upstream credential to the initiating user and login, and enforce that binding before each outbound request, retry, or queued job.
- Stop writing or returning ArcusAir tokens in shared captures. Remove existing token fields from stored records while retaining required reconciliation data. Clear per-tab credentials when the user logs out, switches account, or leaves the authenticated ArcusAir context.
- Verify with synthetic upstream responses that logged-out requests, account switches, stale captures, and queued jobs after logout produce no outbound requests. Include Jasper in that coverage.

Review scope: static source review of the workspace. Production deployment parity, upstream token lifetime, and upstream logout revocation were not tested.
