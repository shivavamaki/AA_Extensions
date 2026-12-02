# BKN IPD Home Medication Sheet

This unpacked Chrome / Edge extension opens the editable A4 discharge medication sheet from an Arcus AIR IPD encounter. It includes the original offline translation core, glossary, phrase patterns, and meal-card layout.

## Open and use the sheet

1. In Chrome or Edge open `chrome://extensions` or `edge://extensions`, enable Developer mode, and choose **Load unpacked**. Select this `HM_Sheet_BKN` folder.
2. Sign in to Arcus AIR, open the intended IPD encounter, and open its **Discharge Medication** view. Select **🏠💊 Home Medication Sheet (BKN)** on the page or use the extension toolbar button.
3. Check the patient and visit shown on the sheet. Review the orders and allergies, edit the rows as needed, and use the sheet controls to print or save as PDF.
4. Keep the originating Arcus AIR tab on the same encounter when reloading or reverting the sheet. **Revert** retrieves the current Arcus orders and clears the browser-session edits for that visit.

The selected Arcus AIR tab makes the live calls using the application's Angular HTTP client. The extension reads orders and allergies under the signed-in user's session. It saves sheet edits in the extension's browser-session storage and clears them when the browser session ends. It makes no changes to Arcus AIR records.

The reconciliation panel can read live details when the selected Arcus AIR view exposes a reconciliation ID. The printed checklist identifies the shared HM Process status as unavailable in this standalone environment.

## Bundled drug assets

`data/usage-2026-12-02.json` ranks codes from the December 2, 2026 Home Medication Sheet fetch log by the number of distinct visits in which each code appeared. The log reflects sheet use and can include both inpatient and outpatient reports. The first 100 of 311 observed codes were selected, with ties ordered by code. There are 96 matching catalog entries and 96 matching photos. The usage summary contains only drug codes, aggregate visit counts, and asset availability.

All discharge medication rows returned by Arcus AIR remain eligible for the sheet. An item outside the bundle can use its Arcus instructions and the offline translation patterns. Items without a bundled photo use the sheet's placeholder.
