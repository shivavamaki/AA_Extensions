"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const context = vm.createContext({ window: {}, document: { addEventListener() {} } });
for (const file of ["adrtimeline-jasper.js", "page-adrtimeline.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/features/adrtimeline", file), "utf8"), context);
}
const parse = context.window.MedicationJourney.parseEmarEvidence;
const headers = ["Order Item ID", "Drug Name", "Administration Status", "Actual Administration Datetime"];
const rows = [headers, ...["Held", "Refused", "Missed", "Cancelled", "Unknown", "Given"].map(status =>
  ["order-a", "Demo medicine A", status, "30/11/2026 00:15"])];
rows.push(["order-b", "Demo medicine A", "Given", "2026-11-30"]);
rows.push(["order-b", "Demo medicine A", "Given", "2026-11-31T01:00"]);
const evidence = parse([{ name: "Fixture", rows }]);
assert.equal(evidence.state, "partial");
assert.equal(evidence.records.length, 1);
assert.equal(evidence.records[0].at, "2026-11-29T17:15:00.000Z");
assert.equal(evidence.records[0].precision, "minute");
assert.equal(parse([{ rows: [headers] }]).state, "empty");
assert.equal(parse([{ rows: [["Drug", "30/11/2026 00:15"], ["Demo medicine A", "Given"]] }]).records.length, 0);
assert.equal(parse([{ rows: [headers.slice(0, 3).concat("Scheduled Datetime"), rows[6]] }]).records.length, 0);

const [medA, medB] = ["order-a", "order-b"].map(orderItemId => ({ orderItemId, drugName: "Demo medicine A" }));
const journey = { emarEvidence: evidence.records };
const matched = context.buildAdminTimesMap(journey, [medA, medB]);
assert.equal(matched.unmatched, false);
assert.equal([...matched.times.get(medA)][0], "2026-11-30T00:15");
assert.equal(matched.times.has(medB), false);
assert.equal(context.buildAdminTimesMap(journey, [medB]).unmatched, true);
assert.equal(context.buildAdminTimesMap(journey, [medA, { ...medA }]).times.size, 0);
assert.equal(context.buildAdminTimesMap({ adminTimes: evidence.records }, [medA]).times.size, 0);
console.log("ADR eMAR checks passed.");
