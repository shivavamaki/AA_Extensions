# Pharmacy server and BKN Pharmacy Portal review

29 December 2026 · Bangkok

## Executive summary

**Address the 23:00 HM Process archive first.** Synthetic tests reproduced deletion of an unreadable record, replacement of an unreadable archive and loss of a concurrent update. A separate loopback test confirmed that the full patient response returned a stored ArcusAir credential field beyond the intended 96-hour cutoff. The OPD queue also accepts changes without checking the caller's identity.

The review covered the working copy of pharmacy server **3.64.4** and BKN Pharmacy Portal **3.74.0**, including uncommitted changes. The checks used isolated copies, synthetic records and temporary local storage. Production access controls, live traffic and installed versions remain unverified. No live records, application files or deployment settings were changed.

## High priority

### 1. HM Process can lose records during the nightly merge

**Confirmed in isolation.** The 23:00 job catches read errors and continues. It then deletes every file in the original list, including files it failed to archive. An unreadable daily archive is treated as empty and replaced. The merge also runs outside the lock used by HM Process updates.

Three tests reproduced the consequences.

- A valid record and a malformed record produced an archive with one entry. Both source files disappeared.
- An unreadable existing archive was overwritten with the single new record.
- A simulated update saved under the normal write lock immediately after the archive write disappeared when the merge removed the live file. Reloading returned the older record.

**Action.** Before the next scheduled merge, verify recoverable backups and consider pausing the merge until it preserves failed reads. Hold the shared HM Process lock through the entire transaction, stop on an unreadable destination, and remove only successfully archived sources. Test partial failures and saves during the merge. The retention job also runs at 23:00 and should coordinate with the same lock.

[Merge and cleanup](../pharmacy_server/bkn_ks_server.py#L3056) · [Write lock](../pharmacy_server/bkn_ks_server.py#L5124) · [Scheduler startup](../pharmacy_server/bkn_ks_server.py#L6132)

### 2. Full patient reads bypass the capture credential cutoff

**Confirmed on loopback.** A synthetic capture with a current record timestamp and a 100-hour-old credential timestamp returned HTTP 200 on both read paths. The full patient response included the credential field. The visit-specific response removed it. Both responses allowed any browser origin and lacked a cache-control header. The test used a placeholder, so it establishes field disclosure only.

The extension saves captured credentials for shared use. The server applies the 96-hour filter only to the visit-specific response. The full profile returns the complete stored document. Any client that can reach the route and knows the patient identifier can request it without a pharmacy session.

**Action.** Remove credentials from every patient response and stop persisting reusable ArcusAir credentials in shared records. Obtain a fresh session from the requesting user's signed-in tab. Apply authenticated access and `Cache-Control: no-store` to clinical reads. Check the deployed network boundary and review existing stored captures under the hospital's credential-handling process.

[Capture lifetime and filter](../pharmacy_server/bkn_ks_server.py#L2306) · [Patient read paths](../pharmacy_server/bkn_ks_server.py#L4668) · [Response headers](../pharmacy_server/bkn_ks_server.py#L3887) · [Extension capture](../BKNPharmacyPortal/src/main-world/capture-persist.js#L73) · [Profile client](../BKNPharmacyPortal/src/shared/shared-data-client.js#L199)

### 3. OPD queue changes lack a verified staff identity

**Code review.** The OPD queue accepts submissions before the general write check. The completion route explicitly sets `ext_data_write = True`. Staff names come from the submitted body. The queue also returns clinical context on ordinary reads. The server comment cites CORS protection, but the shared handler sends `Access-Control-Allow-Origin: *` and permits PUT and POST. Browser network policy and upstream controls may limit reachability.

A reachable client could submit or complete a case under an unverified name. This affects dispensing status and accountability. The documented network trust policy covers extension writes, while these queue paths bypass even that check.

**Action.** Require a verified staff session for queue changes, derive the actor from that session, and authorize queue reads. Restrict origins to approved clients and test the hosted dispensing page and extension together. Verify the deployed gateway policy before assessing exposure.

[Queue reads](../pharmacy_server/bkn_ks_server.py#L4750) · [PUT authorization](../pharmacy_server/bkn_ks_server.py#L4883) · [Completion](../pharmacy_server/bkn_ks_server.py#L5185) · [Submission](../pharmacy_server/bkn_ks_server.py#L5405) · [CORS](../pharmacy_server/bkn_ks_server.py#L3809)

## Medium priority

### 4. The 1,000th daily OPD case cannot use the completion route

**Confirmed with a synthetic queue.** With 999 existing entries, the generator produced a four-digit suffix. The route parser returned no match because it accepts exactly three digits. A busy day could leave the 1,000th and subsequent cases visible but uncompletable through that route. Actual daily volumes were outside this review.

**Action.** Accept the generator's minimum width of three digits and test creation, retrieval and completion at 999, 1,000 and 1,001. Preserve existing identifiers.

[ID generation](../pharmacy_server/bkn_ks_server.py#L1038) · [Route parsing](../pharmacy_server/bkn_ks_server.py#L4080)

### 5. Dashboard responses include raw request paths and queue identifiers

**Code review.** The request history stores paths and some OPD events include a hospital number. The health and server-status responses expose recent history without a session check. The separate workstation activity route has additional restrictions. The dashboard can disclose identifiers through routine monitoring even though the aggregate fetch summary already normalizes endpoint names.

**Action.** Normalize paths before recording them, omit hospital numbers from event text and restrict detailed status to authorized staff. Test that synthetic identifiers never appear in public health responses.

[OPD events](../pharmacy_server/bkn_ks_server.py#L1059) · [Request history](../pharmacy_server/bkn_ks_server.py#L3586) · [Dashboard response](../pharmacy_server/bkn_ks_server.py#L3665) · [Status routes](../pharmacy_server/bkn_ks_server.py#L4559)

### 6. Pharmacy login sessions have no server-side expiry

**Code review.** The server keeps username and role in memory and looks up the bearer token without checking age. Logout, account deletion and process restart can invalidate sessions. A copied token may remain usable for the lifetime of the process.

**Action.** Add idle and absolute expiration, invalidate sessions when credentials or permissions change, and test expiry with a controlled clock. Confirm any upstream session controls separately.

[Session creation](../pharmacy_server/bkn_ks_server.py#L3496) · [Session lookup](../pharmacy_server/bkn_ks_server.py#L3872) · [Logout](../pharmacy_server/bkn_ks_server.py#L5347)

### 7. IV worklist polling repeatedly scans HM Process history

**Measured locally.** Each visible worklist requests pending ATB cases every 10 seconds. The server loads all HM Process records, copies cached objects, sorts them and then filters for pending requests. The client prevents overlapping requests within a tab and skips hidden tabs.

| Daily archives | Synthetic records | First scan | Median with warm cache |
| ---: | ---: | ---: | ---: |
| 10 | 200 | 132.5 ms | 13.7 ms |
| 60 | 1,200 | 106.8 ms | 18.5 ms |
| 100 | 2,000 | 437.1 ms | 28.4 ms |
| 365 | 7,300 | 638.8 ms | 108.4 ms |

Each archive contained 20 small synthetic records and zero pending requests. The timed work included loading and filtering with local temporary files. First scans started with an empty application cache. Warm medians used seven repeats, with ten repeats for the separate 60-day run. Filesystem caching and background activity can affect first scans. The 365-day run was a stress case beyond the configured 60-day retention period. These figures exclude HTTP, the network share and browser rendering.

**Action.** Maintain a small pending-request index updated on request, acknowledgement and cancellation. Rebuild it from records on startup and verify that older pending requests remain visible. Measure the same workload again before rollout.

[IV polling](../BKNPharmacyPortal/src/features/iv-worklist/page-iv-worklist.js#L103) · [ATB list](../pharmacy_server/bkn_ks_server.py#L4695) · [Archive loading](../pharmacy_server/bkn_ks_server.py#L3012) · [Cache copies](../pharmacy_server/bkn_ks_server.py#L2660)

## Low priority

### 8. Completed capture timers retain visit keys in long-lived tabs

**Confirmed with a mocked extension runtime.** After 1,000 distinct synthetic visits and 1,000 completed saves, the timer map still held 1,000 keys. The pending payload map is cleared, but the timer map retains the patient and visit key until the page closes. The test measured retained entries, not browser memory usage.

**Action.** Delete the timer entry when its callback starts, before awaiting the save. Verify that rapid captures still merge and that a new capture arriving during a save keeps its own timer.

[Capture timer lifecycle](../BKNPharmacyPortal/src/main-world/capture-persist.js#L29)

## Verification and limits

| Check | Result |
| --- | --- |
| Python 3.12.10 syntax | 48 server Python files compiled. |
| Node.js 24.18.0 syntax | 131 copied extension JavaScript files outside the test directory passed. |
| Extension manifest | All 60 checked references for the worker, popup, icons and content scripts resolved. |
| Server unit tests | 159 run, 154 passed, four errors and one failed assertion. |
| Extension tests | All 27 selected standalone scripts passed. The first copy omitted the popup stylesheet. Including it resolved the integration test failure. |

The four server errors came from test doubles missing `_handle_pharmacy_alerts`. The counter test lacked `client_address`, so logging stopped before updating the counter. Supplying the missing handler stubs, including `_handle_inventory_control`, and a loopback client address in memory yielded **21 of 21 passing** across both affected modules. The checked-in suite still needs those fixture updates. The handler's broad exception catch also warrants a focused test that a workstation logging failure leaves API counters intact.

[Counter fixtures](../pharmacy_server/test_api_fetch_summary.py#L53) · [Queue fixtures](../pharmacy_server/test_server_review_regressions.py#L139) · [Logging handler](../pharmacy_server/bkn_ks_server.py#L3795)

The review used the project debugger, security best practices and project improvement skills. The named performance checker was unavailable. Performance checks used Python timing and a Node.js simulation. The bilingual test requires protected server data and was excluded. Live ArcusAir, browser automation, actual network permissions, production records and deployed performance were outside the checks. Findings describe the reviewed working copy and do not establish that a production incident occurred.
