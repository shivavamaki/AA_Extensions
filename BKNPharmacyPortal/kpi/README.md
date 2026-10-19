# KPI Data System (`kpi/`)

**Pharmacy KPI Data System** — daily KPI records (OPD/IPD brief & stat, med errors) with reporting.

## Data
- `GET /api/kpi` — all days; `GET/PUT /api/kpi/{date}` — one day (`YYYY-MM-DD.json`).
- Per-day doc shape: `{ date, opdBrief, ipdBrief, opdStat, ipdStat, medErrors[] }`.
- Section writes (OPD/IPD brief & stat) go through **PUT** `/api/kpi/{date}/{section}` (server merges into the day doc).
- Med errors use different verbs: **POST** `/api/kpi/{date}/med-errors` (append one record, carries `savedAt`) and **DELETE** `/api/kpi/{date}/med-errors/{savedAt}` (remove by `savedAt`).

## Auth model
The KPI app writes as a `chrome-extension://` origin **without logging in** — it relies on the server's trusted-extension bypass (`_is_trusted_extension`). All KPI write routes (PUT sections **and** the med-error POST/DELETE) carry that bypass; anyone else needs editor/admin/super_admin. (The med-error POST/DELETE bypass was added after they were found returning 401 — unlike the PUT sections, they'd been left auth-gated.)

## Files
| File | Role |
|---|---|
| `index.html` | Forms + report views |
| `app.js` | Day load/save, sections, med-error list, charts/reports |
| `styles.css` | Styling |

## Gotchas
- KPI day files are **server-written production data** under `pharmacy_server/data/kpi/` (gitignored). Never hand-edit those files.
- New KPI day files are created on demand by the server.

## Service Quality Indicator dashboard
- Monthly and selected-range totals: Stat OPD <= 5 minutes (90%), Stat IPD <= 15 minutes (90%), HM <= 20 minutes (70%).
- Shows percentage, completed-within-limit count, total count, and mean measured waiting time. Pending/incomplete entries count in the denominator; invalid durations do not count as passes or enter the mean. Empty groups display an em dash.
- HM loads `/api/hmq?all=1`; one queue case represents one prescription, using `createdAt` to `completedAt` for done cases, grouped by Bangkok creation date. Date filters apply to both sources. Load failures appear below the table.
- Excel and PDF include the table. Data Studio JSON includes a `serviceQuality` aggregate and HM source status alongside existing flat rows.
