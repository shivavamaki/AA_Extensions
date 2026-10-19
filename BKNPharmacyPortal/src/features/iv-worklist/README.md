# IV Worklist & Dashboard (`iv-worklist`)

When adding from eMAR, an existing dose with changed dose, frequency, or route triggers an explicit review warning showing queued and current values. No dose is added or updated in that case; review the existing IV Queue entry before preparing or sending. Whitespace and case differences alone do not trigger the warning. Existing preparation details remain intact.

Run queue for IV medicines the pharmacy **prepares** for IPD patients —
antibiotics first, then any admixture. One record per *preparation*, not per
patient: a patient on q6h Meropenem generates four rows a day, and each is
mixed, checked and delivered on its own clock.

**Live queue:** data is stored on the pharmacy server. eMAR supports individual
adds. Controls & summary → **Scan All IV ATB** gets a live session from a signed-in
ArcusAir tab, then fetches all pages of `/inpatient/wardlayout/bedboard` directly.
No manual ward loading is needed. The structured roster supplies patient/visit UIDs,
admission number, HN, active bed and age. The scanner then reads each patient's
paginated Continuous Orders sequentially. A failed roster page aborts the scan;
order failures are listed explicitly and successful coverage is counted accurately.
The preview saves a successful daily order snapshot to `data/iv-atb-scans/YYYY-MM-DD.json` (no session tokens). Scan new cases reuses it for existing admissions; Refresh all fetches existing patients again to detect order changes. Failed fetches are retried next time. Daily scope ensures doses are rescanned for each new day. Select all / Clear selection operate on eligible medicine rows. The preview never modifies the IV queue. Select orders, then Add / Update selected. Orders are
re-fetched before import. Missing preparation rules and unscheduled orders remain
blocked for review. Today's Bangkok dose slots respect order start/end; prepared
bags and existing notes are preserved. Unrelated queue rows are never cancelled.


---

## Why a separate feature

`hmq` queues *patients* through a discharge process. An IV worklist queues
*doses* through a preparation process, and the two differ in ways that make one
shared implementation awkward:

| | HM Process Queue (`hmq`) | IV Worklist (`iv-worklist`) |
|---|---|---|
| Unit of work | one patient visit | one **dose** (drug + time) |
| Volume | ~20/day | 150–400/day |
| Lifecycle | ends at discharge | repeats q6h/q8h/q12h, every day |
| Deadline | soft | **hard** — the dose is due at a ward round time |
| Expiry | n/a | **stability clock** starts at mixing |

The stability clock is the reason this cannot be a status column bolted onto
`hmq`. A prepared bag has a hard expiry (`iv-drugs.json.exp`), and a queue that
cannot express *"mixed 14:05, expires 21:05, still not delivered"* is unsafe.

---

## Workflow

```
  ①            ②            ③            ④            ⑤
ORDERED  →  PENDING  →  PREPARING  →  CHECKED  →  SENT
                 │           │            │
                 └───────────┴────────────┴──→  CANCELLED / RETURNED
```

| # | Status | Who | What happens |
|---|---|---|---|
| ① | `ordered` | (system) | Row appears from the ward's IV order. Not yet pharmacy's. |
| ② | `pending` | pharmacist | Accepted into today's worklist. Sorted by `dueAt`. |
| ③ | `preparing` | technician | Claimed for mixing. **Stability clock starts** → `preparedAt`, `expiresAt`. |
| ④ | `checked` | pharmacist | Second-person verification. Required for HAD; see below. |
| ⑤ | `sent` | porter/nurse | Left the pharmacy, signed for on the ward via the send report. |
| — | `cancelled` | any | Order stopped (patient discharged, drug changed). |
| — | `returned` | ward | Came back unused — separate from cancelled, it may be re-usable before `expiresAt`. |

### Two rules that shape the UI

**High-alert drugs cannot skip ④.** `iv-drugs.json` marks entries
`"type": "HAD"` (KCl, and 8 others today). For those, `preparing → sent`
is refused by the server, not merely hidden in the UI — a workstation with a
stale script must not be able to bypass a double-check.

**Expiry is displayed, never inferred at render time alone.** `expiresAt` is
computed once, server-side, at the `preparing` transition: `preparedAt +
iv-drugs.exp hours`. Clients only compare it to `now`. Two workstations with
different clock skew must not disagree about whether a bag is expired.

---

## Shared data — how this talks to the rest of the portal

The point of building it inside the portal is that the patient is already
known. Nothing here re-types an HN.

```
        ┌──────────────────────────────────────────────┐
        │  pharmacy_server   /api/iv-worklist          │
        │  data/iv-worklist/YYYY-MM-DD.json            │
        └───────────────┬──────────────────────────────┘
                        │  patientuid + patientvisituid
        ┌───────────────┴──────────────────────────────┐
        │        shared-data-client.js                 │
        │  loadCapture / saveCapture / getPatientCtx   │
        └───┬───────────────┬───────────────┬──────────┘
            │               │               │
      ┌─────┴─────┐   ┌─────┴─────┐   ┌─────┴──────┐
      │  hmr      │   │ home-med  │   │ iv-aux-    │
      │ HM Process│   │  Sheet    │   │ sticker    │
      └───────────┘   └───────────┘   └────────────┘
```

Concretely, three integrations are designed in from the start:

1. **`hmr` (HM Process)** — a patient with unfinished IV doses should not
   quietly complete discharge. The worklist exposes
   `GET /api/iv-worklist/by-visit/{visituid}`, so the HM Process card can show
   *"2 IV doses still pending"* next to its existing checklist. Same
   `patientuid` + `patientvisituid` keys the capture bag already uses.

2. **Home Medication Sheet** — IV antibiotics finishing at discharge are
   exactly what gets stepped down to oral. The sheet can list what the patient
   actually received, rather than what was ordered.

3. **`iv-aux-sticker`** — the label already exists. A `preparing` row hands its
   drug + patient + `expiresAt` straight to the sticker page instead of the
   pharmacist re-keying it, and the sticker's expiry then always matches the
   worklist's.

Reference data is read, never duplicated: `rx/iv-drugs.json` for stability and
HAD flags, `rx/mixing-protocols.json` for the mixing steps shown in the drawer.

---

## Files

| File | Role |
|---|---|
| `page-iv-worklist.html` | The board — today's live queue |
| `page-iv-worklist.js` | Board logic, status transitions, drawer |
| `page-iv-worklist.css` | Board + dashboard styling (shared tokens) |
| `page-iv-dashboard.html` | History, workload and turnaround stats |
| `page-iv-dashboard.js` | Dashboard aggregation and charts |
| `iv-worklist-core.js` | Pure logic: status machine, expiry, sorting, grouping |
| `iv-demo-data.js` | **Demo only.** ~40 synthetic rows. Delete when the getter lands. |
| `content-iv-worklist.js` | (later) ArcusAir injection point |

`iv-worklist-core.js` holds no DOM and no fetch, so the status machine can be
unit-tested and reused by the eventual content script.

---

## Record shape

Follows the `hmq` convention — stable id, status, timestamps, `auditLog` —
so the dashboard's history view works the same way.

```jsonc
{
  "id": "IV-20260830-0007",
  "date": "2026-08-30",
  "status": "preparing",

  "patientuid": "5b8a574c3238d86bf0c2121f",  // shared key
  "patientvisituid": "6a1d070e771b27cb0a60bf41",
  "hn": "48-25-011535",
  "name": "MRS. SOMYING JAIDEE",
  "ward": "Ward 6",
  "bed": "612/2",

  "drug": {
    "code": "51001020104003",
    "name": "Meropenem 1 g",
    "dose": "1 g",
    "solvent": "NSS 100 mL",
    "route": "IV infusion",
    "rate": "over 30 min",
    "had": false,                  // ← from rx/iv-drugs.json
    "stabilityHours": 4            // ← from rx/iv-drugs.json .exp
  },

  "dueAt":      "2026-08-30T14:00:00+07:00",
  "preparedAt": "2026-08-30T13:42:11+07:00",
  "expiresAt":  "2026-08-30T17:42:11+07:00",   // preparedAt + stabilityHours
  "checkedAt":  null,
  "deliveredAt": null,

  "preparedBy": "Apsorn",         // names from rx/iv-staff.json
  "checkedBy":  null,
  "priority":   "stat",           // stat | urgent | routine
  "note":       "",

  "auditLog": [
    { "ts": "...", "user": "Apsorn", "action": "Accepted into worklist" },
    { "ts": "...", "user": "Apsorn", "action": "Started preparing" }
  ]
}
```

**Storage:** `data/iv-worklist/YYYY-MM-DD.json`, one file per day — the same
shape `kpi/` uses. A day's worklist is a bounded, naturally-archived unit, and
the dashboard reads a date range by reading N files. This folder is
**production-written and gitignored**, like every other live data folder.

---

## API (proposed)

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/iv-worklist?date=YYYY-MM-DD` | One day's rows |
| `GET` | `/api/iv-worklist/range?from=&to=` | Dashboard history |
| `GET` | `/api/iv-worklist/by-visit/{visituid}` | **Cross-feature hook** for `hmr` |
| `POST` | `/api/iv-worklist` | Add a row |
| `PATCH` | `/api/iv-worklist/{id}` | Status transition (server validates + stamps times) |

Transitions go through `PATCH`, never a blind `PUT` of the whole record: the
server owns `expiresAt`, the HAD rule and the `auditLog` append. Two
technicians claiming the same dose is resolved server-side, the same way the
`hmq` queue resolves a double-claim.

---

## Pending: the data getter

Everything above is real except where the rows come from. When the extractor
lands it should populate the record's `drug`, `dueAt`, `patientuid` and
`patientvisituid`, then `POST` to the worklist. Two open questions worth
settling with real data in hand:

- **What identifies a repeating dose?** A q6h order is one ArcusAir order but
  four worklist rows. Whether the getter expands the schedule, or the server
  does from a frequency + start time, decides where `frequencymaster.json`
  gets consulted.
- **Do amendments arrive as a new order or an edit?** If a ward changes the
  dose after 13:00's bag is mixed, the already-prepared row must not silently
  mutate — it needs `cancelled` + a fresh row, so the audit trail shows a bag
  was made and discarded.

Until then `iv-demo-data.js` fills the board so the workflow and UI can be
reviewed.


---

## v2 — what the board actually does

**Default view is ward-grouped, rooms in numeric order.** That is the order the
pharmacy works and the porter walks. Room sorting is numeric, not lexical, so
`902` precedes `1002`, and the `ICU`/`CCU` letter prefixes sort after the
numbered wards. The kanban board is still one click away for the "what stage is
everything at" question.

**Four filters, combined with AND**, each multi-select — an empty row means *no
restriction*, not *nothing*:

| Filter | Source |
|---|---|
| ⏱ Admin time | the master sheet's q-hour columns (00, 02, 06, 10, 12, 14, 18, 22) |
| 🏥 Ward | derived from the room number's first digit; `ICU`/`CCU` by prefix |
| 💊 Medicine | distinct drugs on the sheet |
| 📋 Status | the workflow states |

**Stickers are built in, not a separate page.** `iv-sticker-print.js` reuses the
*exact* markup, class names and `@page` rules from `iv-aux-sticker/iv_sticker.js`
— IPD at 8 × 3.5 cm, small at 4 × 2 cm — so a label printed from the board comes
off the same roll as one printed from the IV Label page. The gain over re-keying
is that the printed expiry is the row's own `expiresAt`: **the label and the
board can never disagree about when the bag dies.** Print one from the drawer,
or a whole ward's worth from the ward header.

**The send report is the delivery record.** Grouped ward → room so the round is
walked in order, one signature column per row, HAD flagged in red. It only
includes rows in `checked` or `sent` — what is still being mixed, or already
gone, does not belong on the sheet the porter carries.

Printing goes through a hidden same-document iframe rather than `window.open()`:
a popup is blocked both in an extension page and inside the artifact preview,
while an iframe prints from any context. It waits on `document.fonts.ready`
before calling `print()`, or the first label comes out in a fallback face at the
wrong width.

## Demo data

`iv-demo-data.js` is now generated from the real **IV_ATB_Master 2026** sheet:
38 standing orders across 8 wards, with the real rooms, drugs, doses, diluents,
frequencies, q-hour slots and ward remarks. One row per **dose**, so those 38
orders expand to ~57 doses a day. Status is assigned from the clock, so the
board reads like a real mid-shift.

**HNs and patient names are synthetic** — the master sheet holds real patients
and none of that is reproduced.

> **Stability needs confirming.** The master file's `exp` is in *days*
> (Cefazolin 7, Vancomycin 14) — that is vial/storage stability, not the in-use
> limit for a hung bag. `DRUG_INFO.hours` in the demo carries a practical in-use
> window instead (Meropenem 4 h, Pip/Tazo 12 h, most cephalosporins 24 h). Those
> numbers drive the expiry badge staff will act on, so confirm them with the IV
> team before go-live.

---

## Adding a case from ArcusAir (eMAR)

`content-iv-worklist.js` injects a **💉 Add to IV Queue** button into ArcusAir's
*Edit Administration Timings* dialog, beside the drug-name heading. It runs on
the eMAR route only (`#!/inpatient/emar`), checked on every injection attempt
because ArcusAir is a hash-router SPA and never reloads the page.

That dialog is the right anchor because it is the one moment where ArcusAir has
already stated the drug, the frequency **and** the exact administration time the
ward intends — so nothing has to be re-fetched or guessed.

| Read | From |
|---|---|
| Drug | the `<h4>` heading |
| Frequency | `Frequency : …` in the dialog text |
| Slot | the **last** `.tp` time-picker (`input.tp_hr` + `input.tp_min`) |
| HN / name / ward / room | the eMAR patient banner |

**The last picker, deliberately.** The dialog shows the current timing first and
*New Timings* second; when a nurse is moving a dose, the second one is the round
the bag actually has to make. Values are read from the live `.value` property,
not `getAttribute('value')`, or an edited time is missed.

**Duplicate guard.** Before adding, it GETs today's rows and matches on
HN + drug + slot. If the dose is already queued it says so — with the row's
current status — instead of silently creating a second bag for the same round.
Matching is on those three fields rather than an order id because the eMAR
dialog never exposes the order-item uid.

The generated `#dialogContent_NNN` id changes on every open, so it is never used
as a selector; injection is anchored structurally and re-runs from a debounced
MutationObserver plus a light poll, the same way `content-hmr.js` handles
ArcusAir dialogs that Angular rebuilds.

> Rows added this way carry `orderItemId: "emar:<hn>:<drug>"` and no
> `patientvisituid` — the dialog exposes neither. When the getter lands, its
> rows will key on the real order uid, so a dose added by hand and the same dose
> synced from the API will **not** deduplicate against each other. Worth
> resolving before both paths run together.

## Server-hosted presets (3.63.1)

IV Presets runs at `/iv-presets` on the configured pharmacy server. Open it from the extension popup or IV Worklist. The legacy extension editor redirects to the server. Preset data remains in `data/rx/iv-prep-db.json`; hosted edits use the existing server authentication. Server assets reuse the extension source files.


## Queue safety corrections — 2026-10-19

Implemented the eight findings from the IV queue review:

- Server and UI refuse sending expired doses or doses without a valid expiry. Checked doses must still have a distinct named preparer/checker when sent.
- Same-status requests are idempotent and cannot replace signatures or reset preparation/check timestamps. Signer corrections after checking are validated together and correction fields/actors are recorded in the audit log.
- A global mix time is now a default for unprepared doses. Before labels print, missing mix times are saved through the API and the returned server expiry is used. Existing preparation/expiry values survive reprints. Failed saves stop that print job. Starting preparation preserves an already explicitly saved mix time.
- The visible board fetches fresh server rows every 30 seconds and when the tab becomes visible. Overlapping fetches are blocked, active edits/writes are protected, and a refresh failure retains existing rows with a stale-data warning.
- Ward and global send sheets share one ready-only print path. No fallback to all ward doses is permitted; expired/invalid checked doses are excluded. All print jobs re-read server rows and exclude cancelled, returned, and removed doses.
- Corrections are serialized. Failed writes show an error and restore confirmed row values when there is no newer draft. Printing/status actions wait for saves and refuse unsaved drafts.
- Opening or periodically repainting a drawer never adopts/saves header signatures. Header names are placeholders and can be used for an explicit status action.
- Clock slots normalize optional seconds once in the ward list, board, filters, and drawer. The current-day API key uses Asia/Bangkok explicitly.

Activation: restart the pharmacy Python server for validation/API changes, reload the extension, and reopen/reload IV Worklist. Existing production records are not migrated or rewritten. Invalid legacy signers/expiry must be corrected explicitly before sending.

Synthetic checks (no live patient writes):

```powershell
python -m unittest discover -s pharmacy_server -p test_iv_worklist_safety.py
python -m unittest discover -s pharmacy_server -p test_iv_atb_scan*.py
node --test BKNPharmacyPortal/test/test-iv-labels.cjs
node BKNPharmacyPortal/test/browser-iv-queue.cjs
```


## ArcusAir change alerts — 2026-10-19

A visible Alerts section now sits outside collapsed controls and filters. Queue polls compare administration/due times, dose, frequency, medicine, ward/room, workflow status, removal, and new rows. Overdue doses, expiring/expired preparations, and unacknowledged cancellations are also shown. Queue-only notices can be dismissed for this open page; source-order and cancellation acknowledgements are saved on the server with the staff name.

The IV Worklist checks ArcusAir every two minutes while visible, when returning to the page, or through **Check ArcusAir now**. It obtains a live session from a signed-in ArcusAir tab, reads the complete Bed Board roster, and sequentially re-fetches Continuous Orders for admissions already tracked in the queue. Daily cached scans are bypassed. Tracked non-antibiotic IV orders are included by identity/name; unrelated medicines are not imported.

Successful checks record durable old/new alerts for administration schedule, dose, frequency, medicine, room/ward, active-order disappearance/reactivation, orders needing review, admissions absent from the current Bed Board, and active IV orders not yet in the queue. Prepared bags, queue dose times, statuses, notes, and signatures remain unchanged: a changed order needs explicit pharmacy review. Repeated identical observations do not create duplicate alerts; new changes after acknowledgement do. API/session/pagination failures show incomplete coverage and never imply cancellation or an all-clear result. Monitoring does not run when this page is closed/hidden and is polling, not an instant ArcusAir push.

Restart the Python server and reload the extension/worklist to activate. No live patient data is changed by regression tests.

Additional checks:

```powershell
python -m unittest discover -s pharmacy_server -p test_iv_order_alerts.py
python -m unittest discover -s pharmacy_server -p test_iv_atb_scan_http.py
node BKNPharmacyPortal/test/browser-iv-alerts.cjs
```


## Mixed eMAR/scan duplicate correction — 2026-10-19

Patient cards now bridge a missing patientvisituid only through an unambiguous HN + admission-number mapping. A manually added row and scanned row for the same admission share one card; different admissions and legitimate multi-time doses remain separate dose records.

Server sync normalizes HH:MM versus HH:MM:SS and admission fallback identity. A manual eMAR add at an existing scanned dose time reuses that scanned identity. A conflicting once-daily time returns HTTP 409 instead of adding another dose; the eMAR add can explicitly confirm a time correction on the existing dose. Existing notes, prepared drug details, mix time, expiry, and workflow are preserved.

Existing scanned/manual daily conflicts show **Use [manual time] on existing dose**. Confirmation updates the scanned record's administration time and soft-removes the unprepared manual duplicate, linking its retained audit record to the original. It refuses ambiguous orders, prepared manual duplicates, terminal records, and missing staff names. Labels and preparation/sending transitions are blocked for unresolved daily scan/manual conflicts. This does not automatically delete a second dose or choose between two times from a screenshot.

Restart Python and reload the extension/Arcus/IV Queue. For the reported room-410 case, review 23:59 versus 14:00 and use the explicit time-resolution control if 14:00 is the intended time. Preparation and removal history are retained.

Checks: `python -m unittest discover -s pharmacy_server -p test_iv_duplicates.py`, `node --test BKNPharmacyPortal/test/test-iv-labels.cjs`, and `node BKNPharmacyPortal/test/browser-iv-duplicates.cjs` (all synthetic data).
