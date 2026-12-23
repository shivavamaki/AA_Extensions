# Changelog

## 3.73.0 — 2026-12-23

- Add Alert Center under Super User Tools for manual LINE group messages.
- Display the monthly free LINE quota, approximate remaining group sends and acknowledgement history.
- Support text alerts with a LINE acknowledgement button and mention-only bot replies.
- Retire the earlier mobile web receiver and automatic IV alert routing.

## 3.64.4 — 2026-10-15

- Remove individual IV doses from the active queue while retaining the record, staff attribution, timestamp and full audit log in Removed view.
- Block edits and automatic reimports of removed doses.
- Add collapsible department groups and a divider before the board.

## 3.64.3 — 2026-10-15

- Add a global label mix time with Now/Clear after Checked by; calculate printed expiry per medicine without changing stored preparation records.
- Expose admin-time and medicine dropdown filters alongside existing filter chips.
- Print patient and prep stickers together in one department label batch, using the current filtered group.

## 3.64.2 — 2026-10-15

- Add Select all / Clear selection to IV ATB scan review, preserving separate medicines and dose slots per admission.
- Save successful daily order fetches on the pharmacy server; default scans fetch only admissions without a saved result. Refresh all bypasses saved results.
- Always recheck selected orders before importing; deduplicate repeated dose identities and preserve preparation workflow state.

## 3.64.1 — 2026-10-15

- Fetch current inpatient IDs directly from paginated ArcusAir Bed Board API; remove the requirement to load every ward or rely on captured visit maps.
- Resolve the current active bed and patient age from structured API fields.
- Count only successful order scans and clearly report incomplete coverage.

## 3.64.0 — 2026-10-15

- Add Scan All IV ATB to IV Worklist Controls & summary, with refreshed IPD roster, sequential per-visit Continuous Orders scans, selectable review, stop/rescan, and explicit scan failures.
- Recheck selected orders before importing; retain prepared bags, existing notes, and eMAR queue identities.
- Share the existing IPD report/XLS parser between the popup and scanner.
- Include the readable HM dashboard and separate IPD/OPD popup groups.

## 3.63.1 — 2026-10-14

- Host IV Presets at `/iv-presets` on the pharmacy server; the old extension page redirects there.
- Add an IV Presets popup shortcut and update the worklist link to use the configured server URL.
- Preserve the server preset database and existing save authorization.
- Pair with pharmacy server 3.63.1; reload the extension after updating.

## 3.63.0 — 2026-10-14

- Connect hosted HM dashboard manual checks and notes to the admission's HM Process record, with cross-day visit linking and card refresh.
- Autofill dashboard staff names from ArcusAir through the extension bridge; allow saved pharmacist selection and manual fallback.
- Show the shared pharmacist note on the Home Medication Sheet in place of the signature area; hide the note when empty.
- Deliver ATB-before-discharge requests to IV Worklist popups with persisted acknowledgement history.
- Compact IV Worklist header and filters, remove the retired alert strip, and add editable preparation notes.
- Keep Patient sticker settings; resize Prep sticker to 8 × 3.5 cm, include diluent, enlarge prep text 25%, and keep expiry in the footer.
- Update IV feature metadata to 0.0.2 alpha.

Deployment requires the matching pharmacy server updates. Reload the extension, refresh ArcusAir, and open the feature pages.

