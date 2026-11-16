# Mobile preparation packages — proposed contract

Status: local design only. No external hosting, real-data export, network exposure, or production integration is enabled by this document.

## Confirmed requirements (20 October 2026)

- Hosting must remain on a free plan. Proposed target: Cloudflare Workers for the mobile site/API and D1 for limited packages/submissions, using the provider's HTTPS hostname instead of buying a domain. Confirm service limits and approved data location before deployment. Exhausted free quotas must produce an unavailable response; do not automatically upgrade or enable paid resources.
- Pharmacy-server users are the authoritative staff accounts. Register/create users on the pharmacy server; no independent public registration or cloud-admin privilege inheritance. Existing admin accounts receive only explicitly granted preparation permissions on mobile.
- Daily package expiry means **00:00 Asia/Bangkok at the start of the next calendar day**, not 24 hours after publication. For example, a package published at 23:50 Bangkok expires ten minutes later. The server enforces expiry on lookup, reads and submissions, regardless of cleanup timing. Republishing or a new revision cannot extend the same workday beyond midnight.
- Daily access expiry is distinct from deletion: pending submissions must remain available to the internal importer after midnight. Expired package medicine rows can be removed by cleanup, while minimal submission/receipt metadata remains until imported and its separate retention policy is agreed. Do not silently delete unimported work at midnight.

### Account integration without exposing the hospital server

The external site cannot call the internal `/api/auth/login` directly. The internal bridge must verify mobile sign-in through its outbound connection, or issue mobile enrollment from an existing authenticated pharmacy-server session. No pharmacy password hashes, hospital session cookies, or account database are exported.

For a first pilot, use **workstation-approved phone enrollment**: staff sign in with their pharmacy-server account on a hospital workstation, approve a short-lived one-use pairing challenge shown on the phone, and receive a mobile preparation session linked to that account. The challenge conveys no order data and cannot enroll another staff identity. Registration remains an internal account-management operation. Enrollment/session validity ends no later than midnight Bangkok, with earlier expiry and revocation permitted.

If entering the same username/password directly on the external phone page is required, implement a separately reviewed encrypted authentication-request relay with internal verification, bounded requests, generic errors, rate limits and short timeouts. The bridge must be online; there is no offline password-verification fallback or copied credential database. This is additional work, not functionality already provided by the current server.

The bridge sends mobile-account revocations and a freshness heartbeat outward. Block new sign-ins and preparation submissions when identity/source freshness is beyond the agreed threshold. Removing or disabling an internal account must also revoke its mobile sessions; do not wait until the next day when the bridge is online.

Hosting references checked on 20 October 2026: https://developers.cloudflare.com/workers/platform/pricing/ and https://developers.cloudflare.com/d1/platform/pricing/. Free capacity is limited and is not a promise of uninterrupted clinical availability; preserve the existing desktop workflow.

## Findings from the current code

- `BKNPharmacyPortal/src/features/automate/content/paperless-checker.js`, `reviewSnapshot()`, exposes a prescription/order number, mode, status, checked count, and medicine rows containing `code` and `checked`. Repeated medicine codes represent separate rows. It does not expose reviewed medicine quantities, names, or preparation instructions through this snapshot.
- `BKNPharmacyPortal/src/features/automate/paperless-review-store.js` keeps these snapshots and audit events in `chrome.storage.local`. This is not a pharmacy-server order database. A workstation export/publish step is required.
- `medication_preparation.py` stores append-only preparation acknowledgements with `orderNumber`, `staffName`, `preparedAt`, and scan date. Its existing identity method is staff selection, not authenticated mobile identity. Its duplicate key is staff + order + scan date; it has no package/revision concept.
- The current desktop preparation page reads the staff list and searchable preparation history. Those endpoints must not be exposed by the external service.

## Proposed first release

An order package is a limited data envelope, not a Docker container or a copy of the pharmacy server. One reviewed order is one package. Physical containers can be added later as children of an order without changing its identity.

The mobile page can view the published order number, source status, medicine codes and snapshot progress; it can submit a preparation acknowledgement. Code-only rows must be labelled as such. They do not verify dose, quantity, medicine selection, or clinical suitability. Full preparation instructions require a separately designed, reviewed source capture; do not invent them from codes.

The desktop workflow remains available for staff without phones.

## Connections

1. Inside the hospital, an authorized staff member selects a current Paperless Checker order and explicitly publishes its package to selected mobile staff.
2. A local bridge accepts only an allowlisted, validated export from the extension. It does not copy the raw browser session, whole audit log, DOM, Arcus tokens, cookies, or patient context.
3. An internal publisher uploads the validated package to an independent HTTPS service through an outbound connection. The publisher credential stays on the hospital workstation/server.
4. A phone on cellular or ordinary internet signs in to that service. Its rear camera decodes the existing order barcode locally. Camera images are not uploaded.
5. The phone submits the scanned order number to an authenticated lookup. Only packages assigned to that staff member can be returned; no order directory, fuzzy search, or general history is provided.
6. The service issues a short-lived order-scoped grant. Subsequent reads and submissions validate staff, assignment, package ID, revision, expiry and revocation.
7. An internal bridge polls for submissions through an outbound connection, validates them against the latest known package/source state, and records accepted preparation acknowledgements separately from checker state.

There is no internet route to the pharmacy server or ArcusAir. Do not implement a generic URL proxy, reuse hospital-subnet trust, or mount a hospital data directory in the external service. This separation does not itself bypass organizational restrictions on publishing data or outbound connections.

## Data contracts

The external service accepts only these package fields; unknown fields are rejected rather than copied. Publication assignment and source-to-package mappings are server-side control records, not readable package fields.

Synthetic example (timestamps illustrate the format, not an agreed expiry policy):

```json
{
  "schemaVersion": 1,
  "packageId": "pkg_6e4b668a7cf842b8ba1ec696615f6465",
  "revision": 1,
  "orderNumber": "I-DEMO-000001",
  "publishedAt": "2026-10-20T08:00:00Z",
  "sourceCapturedAt": "2026-10-20T07:59:50Z",
  "validUntil": "2026-10-20T12:00:00Z",
  "state": "active",
  "contentMode": "checker-codes-only",
  "sourceStatus": "Ordered",
  "medicineRows": [
    {"rowId": "row_a1", "code": "DEMO-MED-A", "sourceChecked": true},
    {"rowId": "row_a2", "code": "DEMO-MED-A", "sourceChecked": false}
  ]
}
```

- `packageId` is random and separate from the printed order number. Possession of either identifier is not authentication.
- `rowId` is unique within a revision. Repeated codes remain separate rows.
- `sourceChecked` is a historical checker snapshot, not a phone preparation result or proof of dispensing.
- `validUntil` is set by the publisher within a server-enforced maximum. The duration and deletion period require an agreed policy before deployment.
- No HN, patient name, visit UID, DOB, diagnosis, allergy, staff master list, raw events, free-text clinical notes, or credentials are permitted in v1.
- Order numbers and medicine codes still need an approved hosting/data-handling decision; removing names does not establish that the package is anonymous.

Phone submission:

```json
{
  "schemaVersion": 1,
  "submissionId": "sub_2eaad1c91ca84b4e980d5091f685cc686",
  "packageId": "pkg_6e4b668a7cf842b8ba1ec696615f6465",
  "revision": 1,
  "action": "preparation_acknowledged"
}
```

The external service stamps authenticated `staffId` and `receivedAt`; a phone cannot supply its own staff name or authoritative timestamp. Phone permissions cannot edit medicine rows, source status, assignments, expiry, or order number. There is no automatic checker confirmation, allocation, dispensing, or Arcus button click.

## Proposed service endpoints

| Caller | Operation | Scope |
| --- | --- | --- |
| Hospital publisher | PUT `/bridge/packages/{id}` | Create/replace with monotonically increasing revision and explicit staff assignments |
| Hospital publisher | POST `/bridge/packages/{id}/revoke` | Revoke a package immediately |
| Authenticated phone | POST `/mobile/order-lookup` | Exact barcode lookup within assigned active packages; generic unavailable response otherwise |
| Authenticated phone | GET `/mobile/packages/{id}` | Assigned package with matching short-lived order grant |
| Authenticated phone | POST `/mobile/packages/{id}/submissions` | Current revision, limited preparation action, idempotent submission ID |
| Hospital importer | GET `/bridge/submissions?cursor=...` | Bounded, durable submission feed; no delete-on-read |
| Hospital importer | POST `/bridge/submissions/{id}/receipt` | Record import outcome after local persistence succeeds |

Mobile accounts cannot call bridge endpoints. Publisher/importer credentials are separate from mobile sessions. No anonymous barcode lookup, shared public staff dropdown, wildcard CORS, or publicly readable package storage. Barcode decoding uses a browser-compatible fallback library for phones without a native barcode API. HTTPS with a trusted certificate is required for live camera access.

## Changes, failures and conflicts

- Any source-order change requires a new revision or revocation. Reusing an order number on a later day cannot silently resolve to an old package: lookup must return exactly one authorized active package or require explicit disambiguation.
- The package content cannot be derived by exporting an entire browser snapshot. An exporter deliberately selects fields from a stable current order, verifies that the order did not change during capture, and creates revision-scoped row IDs.
- An external service cannot know immediately that an internal order changed while disconnected. Show publication time and last successful bridge contact. After an agreed freshness timeout, block new confirmations until the bridge reconnects. Never describe a snapshot as a live Arcus order.
- Phone success means **submitted**, followed by **accepted internally** after import. Do not show **saved to pharmacy server** on external acceptance alone.
- A server-confirmed receipt is required before clearing a pending submission. Retry the same `submissionId`; do not create a new ID after a timeout. The importer records processed IDs durably so a retry cannot duplicate an acknowledgement.
- Reject stale revisions, expired/revoked packages, unassigned staff, and reused submission IDs with different payloads. Two simultaneous staff submissions for one package/revision enter a defined already-acknowledged/conflict outcome rather than independently advancing the workflow twice.
- Import rechecks the latest captured source revision. If unavailable or changed, hold for review rather than acknowledging the old order. Matching a package alone does not prove current clinical validity.
- Existing desktop log identity and deduplication are not sufficient for this contract. Add package/revision/submission fields and a distinct authenticated identity method in a future integration; do not silently turn mobile sign-in into the existing staff-selection claim.
- Once locally committed, keep the submission ID and outcome even if sending the external receipt fails. Repeated feed delivery returns the same outcome.

## Implementation sequence and release checks

1. **Local contract and synthetic fixtures:** validate allowlists, duplicated codes, source revisions, lookup ambiguity, expiration, and idempotency. No real package leaves the hospital.
2. **Local mobile prototype:** camera scan, one-order view, explicit submit, and submission/import receipt states. Test Android and iPhone, slow networks, camera denial, offline retry and duplicate scans.
3. **Workstation bridge:** explicit publish/revoke controls, freshness tracking, separate publisher/importer credentials, durable outbox/inbox and local review of conflicts. Keep existing workflows unchanged.
4. **Approved external pilot:** choose hosting, staff identity, assignments, certificate, permitted data fields, expiry/retention and monitoring before deployment. Verify that attempts to access unrelated orders or bridge APIs fail.

Remaining decisions: approve the proposed free hosting/data location; choose workstation-approved enrollment versus direct-password relay; determine who assigns packages to which staff; confirm whether code-only acknowledgements meet the first pilot's needs; set freshness timeout and submission-receipt retention. Daily package access expiry is fixed at Bangkok midnight. These decisions gate external deployment, not local schema/prototype work.
