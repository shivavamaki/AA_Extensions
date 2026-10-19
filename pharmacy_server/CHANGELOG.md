# Changelog

## 3.64.4 — 2026-10-15

- Remove individual IV doses from the active queue while retaining the record, staff attribution, timestamp and full audit log in Removed view.
- Block edits and automatic reimports of removed doses.
- Add collapsible department groups and a divider before the board.

## 3.64.2 — 2026-10-15

- Add Select all / Clear selection to IV ATB scan review, preserving separate medicines and dose slots per admission.
- Save successful daily order fetches on the pharmacy server; default scans fetch only admissions without a saved result. Refresh all bypasses saved results.
- Always recheck selected orders before importing; deduplicate repeated dose identities and preserve preparation workflow state.

## 3.64.1 — 2026-10-15

- Fetch current inpatient IDs directly from paginated ArcusAir Bed Board API; remove the requirement to load every ward or rely on captured visit maps.
- Resolve the current active bed and patient age from structured API fields.
- Count only successful order scans and clearly report incomplete coverage.

## 3.64.0 — 2026-10-15

- Add a read-only paginated Continuous Orders preview and selected revalidated IV antibiotic imports.
- Convert administration times to Bangkok time and filter inactive, stopped, oral, PRN/unscheduled, and out-of-date doses.
- Require matching preparation rules before queue import; preserve prepared bags and notes, avoid duplicate eMAR doses, and never cancel unrelated queue rows.

## 3.63.1 — 2026-10-14

- Serve the IV preset editor and allowlisted assets from `/iv-presets` and `/iv-presets-assets/`.
- Reuse extension source assets so server and extension copies cannot diverge.
- Preserve existing `/api/iv-prep-db` persistence and editor authorization.
- Add server manifest metadata and report paired server/extension versions in health/status responses.
- Includes the shared HM checklist/notes, discharge completion, historical pharmacist list, and IV ATB request support introduced during this release cycle.

