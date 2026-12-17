# Automate in BKN Pharmacy Portal

Integrated from the working Automate 4.8.3 project into Portal 3.62.2.
The original Automate directory is retained as a fallback; the portal is self-contained.

## Redundancy decisions

| Area | Decision |
| --- | --- |
| Extension manifest | One portal manifest; preserve its key, identity, permissions and features. Add downloads and debugger. Existing localhost host permission already covers port 8765. |
| Popup HTML | One portal popup with an Automate tab containing all seven cards and sixteen original controls. |
| Popup JavaScript and CSS | Separate feature controller in a private scope and styles scoped to #tab-automate. Reuse the portal's existing tab navigation and saved active tab. Remove the unused standalone version label code. |
| Background worker | One portal worker entry point imports Automate's handlers. Keep CDP, per-tab settings, downloads, and review storage in separate files. Imports resolve from the root worker. |
| Arcus MAIN hooks | Keep both: portal captures patient/reconciliation context; Automate captures auth, API discovery, interaction recording and dispense scope. Both chain their predecessors; integration tests verify native XHR runs once and both auth bridges receive data. |
| Automate content/hmr.js | Omitted: not loaded by the source manifest; the portal already owns the active HMR feature. |
| Portal paperless test overlay | Preserve as a separate existing test tool; do not inject it in the portal manifest. The integrated checker retains its conflict guard. |
| Server requests | Keep Automate serverGet and portal BKN_SERVER_PROXY contracts separate: different response shapes and existing callers. Message ownership is tested together. |
| Content modules and review page | Preserve active modules as separate files with their load order and tab-local settings. Rewrite extension-root resource URLs. |
| Tests | Keep Automate tests alongside the feature; read the actual portal manifest through a test-only path adapter, not a second manifest. |

## Behavior fixes included

- Popup navigation prefers the active Arcus tab before another Arcus tab in the same window.
- Fix the portal's pre-existing patient-context storage regression: content scripts use their in-memory context and server snapshot; trusted extension pages may also use session storage. Storage denial does not prevent the server snapshot.
- Existing working-tree changes in both projects were preserved.

## Activate

1. Stop running automation before switching extensions.
2. Disable the separate Arcus Toolkit / Automate extension to avoid two extensions controlling the same page.
3. Reload BKN Pharmacy Portal from chrome://extensions (or load this portal folder unpacked). Chrome may request the added downloads/debugger permissions.
4. Reload open Arcus tabs, then open BKN Pharmacy Portal > Automate.
5. Confirm per-tab settings before a real run. Old Automate extension-local settings and review history belong to its separate extension ID and are not automatically transferred. The portal's existing identity and storage remain intact.

## Verification

- All nine existing portal test files pass, including 32 pattern-matcher cases.
- All nineteen Automate unit cases and five new integration cases pass.
- Offline Chrome checks pass for six automation panels, twelve paperless workflow cases plus drag/position persistence, eight review-page cases, and the full portal popup.
- Popup browser check: five tabs, seven Automate cards, sixteen controls, tab persistence, review URL, and no JavaScript errors.
- Combined isolated scripts compile without global declaration collisions.
- Live authenticated Arcus/CDP actions, actual downloads, and pharmacy-server writes still require a workstation smoke check; tests used synthetic data and mocked services.

## Dispensing mode

From the outpatient pharmacist workbench, **ส่งไปห้องจ่ายยา** saves the number shown in **Order Details** with the queue case. Press **Dispensing mode** in Arcus Auto to open the queue sidebar. Select a case to set **Status** to **All**, search the exact **Order Number**, and open the matching first result in ArcusAir. Use the native ArcusAir **Dispense** toolbar button and manually confirm the dispense. The **เรียกคิว** button in the queue row opens Queue Caller.

Dispensing mode tracks staff clicks on the native Dispense and confirmation buttons for the linked case. The queue case closes after ArcusAir shows **Dispensed** and the pharmacy server verifies the linked patient visit. The overlay keeps its queue and selection through workbench and native Dispense page changes until the user clicks **ปิด**. ArcusAir warnings appear in front of the overlay for review. If the queue save fails, **ลองบันทึกอีกครั้ง** retries the queue save.

The sidebar loads queue summaries, and the native workbench shows the selected patient's order, OPD summary, laboratory results, and medication history. The history pane docks between the queue and the order when there is room and below the queue on narrower layouts. The pharmacy server supplies the full case when it needs to verify a dispensing request.

The Queue Caller control above the sidebar opens a small extension window containing the caller iframe. Its top-level extension origin allows the caller's session cookies using the existing host permission. Press the control again to focus the existing window, or open the caller in its own tab.

Run from EXT:

```powershell
Get-ChildItem BKNPharmacyPortal/test/test-*.js | ForEach-Object { node $_.FullName }
node --test BKNPharmacyPortal/test/test-automate-integration.cjs BKNPharmacyPortal/src/features/automate/tests/tab-behavior.test.cjs BKNPharmacyPortal/src/features/automate/tests/paperless-review.test.cjs
node BKNPharmacyPortal/test/browser-automate-popup.cjs
node BKNPharmacyPortal/src/features/automate/tests/browser-panels.cjs
node BKNPharmacyPortal/src/features/automate/tests/browser-paperless.cjs
node BKNPharmacyPortal/src/features/automate/tests/browser-paperless-review.cjs
```

To save a popup screenshot, set AUTOMATE_SCREENSHOT to the output PNG path before running the popup browser test. By default tests leave no screenshots in the repository.

## Allocation and override update (3.62.1)

The supplied workflow recording showed 65 automatic Close events in 1,013 ms. Review found HMR's passive modal closer could dispatch two clicks per attempt and retry during mutation bursts. It now yields to active Automate, IP Fill, and Paperless owners; its independent retries are bounded per dialog.

- Keep **Medically needed** as the default, as requested. The panel displays an editable Pharmacy override reason with suggestions. Selection must match the exact label offered by Arcus; missing options are left for manual review.
- Allocate is submitted once. Saving the override can itself start allocation, so the runner waits for the workbench instead of pressing Allocate again. An unconfirmed outcome stops the batch for review.
- Automatically handle the reason dialog explicitly, independently of observer timing. Failed selection and allergy alerts stay open for a pharmacist.
- Stop cancels pending option/Save work. Transactions already sent cannot be undone.
- Shared dialog closers use dialog-scoped controls, reject override/allergy dialogs, and prevent concurrent Close loops.
- HMR remains a separate feature; its active HM workflow is unchanged.

Additional regressions:

```powershell
node --test BKNPharmacyPortal/src/features/automate/tests/allocation-coordination.test.cjs
node BKNPharmacyPortal/src/features/automate/tests/browser-allocation.cjs
```

These tests use synthetic DOM and mocked services. They verify the automation logic, not a live authenticated hospital transaction. Reload Portal 3.62.1 and the Arcus tabs to activate the changes; keep the standalone Automate extension disabled.

## Alert closing and Allocate button correction (3.62.2)

Informational dialogs are distinguished from override dialogs by their input controls, not words such as “reason” in their message. The runner waits briefly for alerts after selecting a row and closes informational alerts on the allocation page before submitting. Override and allergy dialogs remain protected.

The final Allocate action prioritizes the supplied #actiondiv > button.md-primary.md-button.md-incustheme-theme.md-ink-ripple with aria-label="Allocate" and ng-click="vm.saveData()". Readiness waits for the live button to become enabled and ignores toolbar buttons, dialog Save buttons, and detached elements.

The allocation browser fixture now uses that exact markup and the real readiness helper, with delayed button enabling and delayed row/allocation alerts. All eleven allocation scenarios and twenty-six unit/integration cases pass. Reload Portal 3.62.2 and the Arcus tab to use this update. Live hospital transactions were not run.

## Compact controls and toggle feedback (3.62.3)

The floating panel uses two-column Mode/Location settings, one-row order filters, compact statistics and one current-step display. The visible log-copy control and redundant Ready/detail text are removed. Record/Export remain under collapsed Tools; diagnostic logs stay in memory. The override reason is shown only when Auto override is enabled.

Manual wait persists per tab and applies when Auto override is off; Auto override takes priority when enabled. Auto override reflects on/off/paused state, including Stop and resume. Turbo locks while connecting or disconnecting and follows the actual driver result, including refused attach/detach. Turbo remains session-only.

Test: node BKNPharmacyPortal/src/features/automate/tests/browser-panel-toggles.cjs. Set AUTOMATE_SCREENSHOT to an optional PNG path for a synthetic panel capture.

## Sidebar panel and reasons (3.62.4)

Auto override offers Doctor is Aware, For extra stock, and Medically needed (default). Existing saved custom reasons remain available. The automation panel mounts after the last item in tri-menu > md-content when the sidebar is at least 180px wide; otherwise it floats. Panel state and controls survive sidebar replacement, including during allocation. Browser checks cover all choices, docking, replacement, fallback, toggle behavior, and allocation regression flows.

## Post-override Allocate confirmation (2026-10-19)

Allocate now permits one final confirmation after an enabled Save is observed in an override dialog and that dialog is removed. It first waits the full route-return budget (normally 20 seconds), then rechecks the allocation route, absence of dialogs, Stop state, and enabled final Allocate button through the existing readiness helper. A closed/cancelled dialog, no-dialog timeout, or a previous post-override confirmation does not authorize another click. Delayed automatic returns remain single submissions. This is a bounded UI recovery, not independent backend proof that a prior submission failed; live workstation verification remains required.

Regression coverage includes a saved override requiring final Allocate and an unconfirmed final Allocate that must not repeat. Existing delayed-return, manual override, allergy, and Stop checks remain enabled.

## Billing completed row condition (2026-10-19)

Conditions > Billing completed is enabled by default and saved per tab. Allocate and Dispense, in Auto refresh and Selected orders modes, require an md-icon with aria-label="Billing Completed" and class icon-allocate-bill inside the candidate row. aria-hidden="true" is normal for this decorative icon and does not disqualify it. Missing icons skip the row; skipped rows do not increment Done/OK/Fail. Auto refresh keeps searching if no eligible rows exist. Turn the condition off to restore unrestricted billing eligibility. Controls are locked during runs. When this condition is enabled, snapshot matching requires exact text rather than falling back to a potentially different row index.

## Combined Override control (2026-10-19)

The panel now uses one Override selector: Manual (wait for pharmacist review), Automatic (save the configured reason, with allergy exclusions), or No wait (automatic handling disabled and no manual wait). No wait preserves the previous both-off setting; it does not bypass protected dialogs. Existing per-tab automatic-enable and manual-wait preferences restore the corresponding selection. Entering Automatic still requests confirmation; cancellation restores the prior selection. The selector and reason are locked during a run or active override handling. Turbo is now inside the collapsed Tools section alongside Record/Export and retains its existing connection behavior.

## Automatic location and outpatient billing (2026-10-19)

Location is now a read-only detected value (Inpatient, Outpatient, or Not detected). Old manual location preferences no longer override detection. Page heading/route detection drives order types and order-number matching; late heading rendering and location changes refresh the panel automatically. The existing inpatient fallback remains for undetected pages while the display explicitly says Not detected.

Billing completed is shown and enforced only for detected outpatient workflows. Inpatient rows bypass the billing icon requirement. The per-tab billing preference is retained while hidden and restored on returning to outpatient.

## Selected Store location label (2026-10-19)

Location displays the full selected store code/name from md-select#storeid, preferring md-select-value .md-text and falling back to its Store: aria-label. The selected store also takes priority for inpatient/outpatient classification; heading and URL detection remain fallbacks. Selected text and aria-label changes update the display and outpatient billing visibility. Removed the legacy display:none rule and placed Location across the panel width with wrapping.

## Auto refresh only (2026-10-19)

Removed the Mode selector and the selected-orders runner. Allocate and Dispense always use Auto refresh, ignoring old saved semi mode. Existing status, location, order-type, billing, and override gates remain. Auto refresh continues searching until Stop, a terminal error, or the existing 500-loop limit. Synthetic allocation scenarios now run through the real auto-refresh entry point and stop after their fixture order.
