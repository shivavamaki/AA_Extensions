"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const feature = path.join(__dirname, "../src/features/patient-sticker");
const content = fs.readFileSync(path.join(feature, "content-patient-sticker.js"), "utf8")
  .replace(/  insertButtons\(\);\s*\}\)\(\);\s*$/, "  globalThis.openAllergyCard = openAllergyCard;\n})();");
const renderer = fs.readFileSync(path.join(feature, "page-allergy-card.js"), "utf8");
const hn = "00-00-000001";
const patientUid = "a".repeat(24);
const visitUid = "b".repeat(24);
const date = "2026-11-30T17:00:00.000Z";

function cell(textContent) {
  return { textContent, getAttribute: () => null };
}

function row(...texts) {
  return { cells: texts.map(cell), getClientRects: () => [{}] };
}

function detailTable(...rows) {
  return { rows: [row("Allergen", "Details", "View and Modify"), ...rows], getClientRects: () => [{}] };
}

async function openCard({ tables = [], stateParams, patientCtx, apiResponse } = {}) {
  const sent = [];
  const requests = [];
  const bannerRows = [
    { children: ["", "Synthetic medicine", "Allergy", "Synthetic rash"].map(cell), querySelector: () => null },
    { children: ["", "Synthetic food", "", "Synthetic hives"].map(cell), querySelector: () => null },
  ];
  const banner = {
    querySelector: () => null,
    querySelectorAll(selector) {
      if (selector.includes("div.overme")) return [cell("Synthetic Patient")];
      if (selector.includes("span.overme")) return [cell(hn)];
      return [];
    },
  };
  const context = vm.createContext({
    document: {
      querySelector(selector) {
        if (selector === "patient-emr-banner") return banner;
        if (selector.startsWith("patient-emr-banner div.sec-banner table")) {
          return { querySelectorAll: () => bannerRows };
        }
        return null;
      },
      querySelectorAll: () => tables,
    },
    MutationObserver: class { observe() {} },
    chrome: { runtime: {
      sendMessage(message) {
        if (message.type === "MJ_EXTRACT_ANGULAR_CTX") {
          return Promise.resolve({ ok: true, data: {
            stateParams,
            patientCtx,
            _raw: { arcusHdrs: { "incus-token": "synthetic", departmentuid: "synthetic-dept" } },
          } });
        }
        sent.push(message);
      },
    } },
    AbortSignal,
    async fetch(url, options) {
      requests.push({ url, body: JSON.parse(options.body) });
      return { ok: true, json: async () => apiResponse };
    },
  });
  vm.runInContext(content, context);
  await context.openAllergyCard();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].type, "OPEN_ALLERGY_CARD");
  return { allergies: sent[0].allergies, requests };
}

(async () => {
  const visible = await openCard({ tables: [
    detailTable(row("Synthetic medicine",
      "Onset Date : 01-12-2026\nRecorded By : Synthetic Pharmacist on 01-12-2026 12:12\nObserved In Visit",
      "Status: Active\nEvent Type: Allergy\nConfirmation: Naranjo Score 2 (Possible ADR)")),
    detailTable(row("Synthetic food",
      "Synthetic hives\nOnset Date : 01-12-2026\nRecorded By : Synthetic Food Recorder on 01-12-2026 12:11",
      "Status: Active")),
  ] });
  assert.equal(visible.requests.length, 0);
  assert.equal(visible.allergies[0].confirmation, "Naranjo Score 2 (Possible ADR)");
  assert.equal(visible.allergies[0].pharmacist, "Synthetic Pharmacist");
  assert.equal(visible.allergies[1].pharmacist, "Synthetic Food Recorder");
  assert.equal(visible.allergies[1].confirmation, "");

  const route = { patientuid: patientUid, patientvisituid: visitUid };
  const apiResponse = { allergy: [
    { patientuid: patientUid, patientmrn: hn, isactive: false },
    { patientuid: patientUid,
      drugallergies: [
        { allergenname: "Synthetic medicine", isactive: false, createdby: { name: "Old Recorder" } },
        { allergenname: "Synthetic medicine", onsetdate: date, confirmationuid: { valuedescription: "Possible ADR" },
          createdby: { name: "Synthetic API Pharmacist" } },
      ],
      foodallergies: [
        { resultitemuid: [{ name: "Synthetic food" }], onsetdate: date, createdby: { name: "Synthetic API Recorder" } },
      ],
    },
  ] };
  const api = await openCard({ stateParams: route, apiResponse });
  assert.equal(api.requests[0].url, "/emr/drugalergy/getallergies");
  assert.deepEqual(api.requests[0].body, { departmentuid: "synthetic-dept", ...route, isdrugallergydoc: true });
  assert.equal(api.allergies[0].confirmation, "Possible ADR");
  assert.equal(api.allergies[0].pharmacist, "Synthetic API Pharmacist");
  assert.equal(api.allergies[1].pharmacist, "Synthetic API Recorder");

  const unverified = await openCard({ stateParams: route, apiResponse: { allergy: [apiResponse.allergy[1]] } });
  assert.equal(unverified.allergies[0].pharmacist, undefined);
  const wrongPatient = await openCard({ patientCtx: { ...route, patientId: "00-00-000002" }, apiResponse });
  assert.equal(wrongPatient.requests.length, 0);

  const page = vm.createContext({
    window: { CoreDom: { escapeHtml: value => value }, CoreMessages: {} },
    document: { addEventListener() {} },
  });
  vm.runInContext(renderer, page);
  for (const record of [visible.allergies[0], api.allergies[0]]) {
    const html = page._rowHtml(record);
    assert.match(html, /class="c-onset-date">01\/12\/2026</);
    assert.ok(html.includes(record.confirmation));
    assert.ok(html.includes(record.pharmacist));
  }

  console.log("PASS: visible confirmation and recorder, API drug and food details, patient identity checks, and Bangkok date");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
