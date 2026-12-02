"use strict";

globalThis.HMStandalone = (() => {
  const asset = (name) => chrome.runtime.getURL("data/" + name);
  const load = async (name) => {
    const response = await fetch(asset(name));
    if (!response.ok) throw new Error("Unable to load " + name);
    return response.json();
  };
  const assets = Promise.all([
    load("medication-db.json"), load("pattern-overrides.json"),
    load("frequencymaster.json"), load("photos.json")
  ]).then(([catalog, patterns, frequencies, photos]) => {
    const frequency = new Map();
    for (const row of frequencies.rows || []) {
      const phrase = clean(row.lang?.TH || row.detail?.localLanguage);
      if (!phrase) continue;
      for (const label of [row.name, row.code]) {
        const key = clean(label).toLowerCase();
        if (key && !frequency.has(key)) frequency.set(key, phrase);
      }
    }
    return {catalog, patterns, frequency, photos};
  });
  let photos = {};
  const ready = assets.then((data) => { photos = data.photos; return data; });
  // Surface bundle errors when the sheet requests the assets.
  void ready.catch(() => {});
  const clean = (text) => String(text ?? "").replace(/\s+/g, " ").trim();
  const first = (value) => (Array.isArray(value) ? value[0] : value) || {};
  const desc = (value) => clean(first(value).valuedescription);

  function mapOrder(item, data) {
    const row = first(item.patientorderitems);
    const drugItem = first(row.orderitemuid);
    const drug = clean(row.orderitemname || drugItem.name);
    const code = clean(row.chargecode || drugItem.code);
    const category = clean(item.ordercattype || first(drugItem.ordercatuid).name);
    if (!drug || (!code.startsWith("51") && !/MEDICINE/i.test(category)) ||
        /cancel/i.test(desc(row.statusuid))) return null;
    const verb = desc(row.instructionuid);
    const dosage = clean(row.dosage || "");
    const doseUnit = desc(row.dosageUOM);
    const route = desc(row.routeuid);
    const freq = first(row.frequencyuid);
    const frequency = clean(freq.name);
    const frequencyTh = data.frequency.get(frequency.toLowerCase()) ||
      data.frequency.get(clean(freq.code).toLowerCase()) || "";
    const comment = /[\u0e00-\u0eff]/.test(verb) ? verb :
      [verb, dosage && [dosage, doseUnit].filter(Boolean).join(" "), frequency].filter(Boolean).join(" ");
    const quantity = row.quantity == null ? "" : clean([row.quantity, desc(row.quantityUOM)].join(" "));
    const adminInstruction = clean(row.administrationinstruction);
    const instructions = data.catalog[code]?.instructions || [];
    const findInstruction = (type) => instructions.find((entry) =>
      clean(entry.type) === type && (clean(entry.TH) || clean(entry.EN)));
    const label = findInstruction("Patient Instruction") || findInstruction("Dispensing Instruction");
    const joinNote = (labelText) => {
      const text = clean(labelText);
      return [adminInstruction, text && !adminInstruction.includes(text) ? text : ""].filter(Boolean).join("\n");
    };
    const thai = joinNote(label?.TH);
    const english = joinNote(label?.EN);
    const provider = clean(first(row.careprovideruid).name || first(item.careprovideruid).name);
    const priority = first(row.priorityuid || item.priorityuid || item.orderpriorityuid);
    const isStat = /stat/i.test(desc(priority)) ||
      /^s$/i.test(clean(priority.relatedvalue || row.orderpriorityvalue || item.orderpriorityvalue));
    const storeFields = ["ordertodepartmentuid", "invstoreuid", "dispensestoreuid", "inventorystoreuid", "storeuid", "departmentuid"];
    const store = [row, item].flatMap((source) => storeFields.map((field) => clean(first(source[field]).name))).find(Boolean) || "";
    return {
      drug, code, comment, dosage, route, frequency, frequencyTh, adminInstruction,
      comments: clean(row.comments || item.comments), note: thai || english, noteEn: english || thai,
      quantity, store, isStat, provider, oral: /oral|\btake\b|รับประทาน/i.test(route + " " + verb),
      broughtFromOutside: row.broughtfromoutside === true
    };
  }

  async function buildMeds(items, data) {
    const meds = [];
    const seen = new Set();
    const fields = ["drug", "code", "comment", "dosage", "route", "frequency", "frequencyTh",
      "adminInstruction", "comments", "note", "noteEn", "quantity", "store", "isStat", "broughtFromOutside"];
    for (const item of items) {
      const med = mapOrder(item, data);
      if (!med) continue;
      const identity = JSON.stringify(fields.map((field) => med[field] || ""));
      if (med.code && seen.has(identity)) continue;
      seen.add(identity);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identity));
      med.sourceRowKey = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      meds.push(med);
    }
    return meds;
  }

  function allergies(raw) {
    const records = raw?.allergy || raw?.allergies;
    if (!records) return {nkda: false, items: [], hasRecord: false};
    const rows = Array.isArray(records) ? records : [records];
    const items = [];
    const seen = new Set();
    const name = (entry) => clean(first(entry).name || first(entry).valuedescription);
    for (const row of rows.filter(Boolean)) {
      for (const type of ["drug", "food", "other"]) {
        for (const entry of row[type + "allergies"] || []) {
          if (!entry || entry.isactive === false || entry.closuredate) continue;
          const allergen = typeof entry === "string" ? clean(entry) :
            name(entry.resultitemuid) || clean(entry.allergenname || entry.name || entry.allergen || entry.drugname || entry.itemname) ||
            ["allergenuid", "tradenameuid", "genericuid", "druggroupuid", "drugallergenuid", "itemuid", "foodallergenuid"]
              .map((field) => name(entry[field])).find(Boolean);
          const key = type + ":" + allergen?.toLowerCase();
          if (!allergen || seen.has(key)) continue;
          seen.add(key);
          items.push({type, allergen, reaction: clean(entry.sideeffects || entry.reaction || entry.symptoms ||
            entry.manifestation || entry.remark || entry.comments || name(entry.reactionuid))});
        }
      }
    }
    return {nkda: !items.length && rows.some((row) => row?.noknowndrugallergies), items, hasRecord: !!rows.length};
  }

  function reconcileMeds(raw) {
    const statusMap = {
      CONTINUE: "continued", CONTINUED: "continued", STOP: "stopped", STOPPED: "stopped",
      DISCONTINUE: "stopped", HOLD: "changed", CHANGE: "changed", CHANGED: "changed", MODIFY: "changed"
    };
    return (raw?.medreconcile?.medicationitems || []).map((row) => {
      const item = first(row.orderitemuid);
      const freq = first(row.frequencyuid);
      const statusRaw = clean(row.reconcilestatus);
      const status = statusMap[statusRaw.toUpperCase()] || "new";
      const frequencyTh = clean(freq.locallangdesc);
      const frequencyEn = clean(freq.name);
      const note = clean(row.comments);
      return {
        drug: clean(row.orderitemname || item.name), code: clean(item.code), status, statusRaw,
        frequency: frequencyTh || frequencyEn, frequencyTh, frequencyEn, note, instruction: note,
        route: desc(row.routeuid), addable: status !== "stopped"
      };
    }).filter((med) => med.drug);
  }

  const context = chrome.runtime.sendMessage({kind: "context"}).catch((error) => ({error: error.message}));
  const cache = (patient, visit) => "med:" + patient + ":" + visit;
  const ok = (json) => ({ok: true, json});

  window.BKNData = {
    clearMedCache(patient, visit) { return chrome.storage.session.remove(cache(patient, visit)); },
    async serverFetch(path) {
      try {
        const data = await ready;
        if (path === "/api/medication-db") return ok(data.catalog);
        if (path === "/api/pattern-overrides") return ok(data.patterns);
        if (path === "/api/report/reconcile-api") {
          const result = await chrome.runtime.sendMessage({kind: "reconcile"});
          if (result.error) throw new Error(result.error);
          return ok({reconcileMeds: reconcileMeds(result.reconcile), available: !!result.reconcile});
        }
        if (path !== "/api/report/home-med-api") throw new Error("This feature requires the shared pharmacy system.");
        const result = await chrome.runtime.sendMessage({kind: "report"});
        if (result.error) throw new Error(result.error);
        const meds = await buildMeds(result.orderitems, data);
        const order = result.orderitems[0] || {};
        const person = first(order.patientuid);
        return ok({
          ok: true, source: "arcus-api", cacheStatus: "live", meds, allMeds: meds.length,
          patient: {
            patientName: clean([desc(person.localnametitleuid), person.localfirstname, person.locallastname].filter(Boolean).join(" ")),
            hn: clean(person.mrn), an: clean(order.ordernumber), room: clean(first(order.beduid).name)
          },
          allergies: allergies(result.allergies)
        });
      } catch (error) {
        return {ok: false, error: error.message};
      }
    },
    async loadMedCache(patient, visit) {
      const key = cache(patient, visit);
      return (await chrome.storage.session.get(key))[key];
    },
    async saveMedCache(patient, visit, value) {
      await chrome.storage.session.set({[cache(patient, visit)]: value});
    }
  };

  return {
    context,
    photo(code) { return photos[code] ? asset("images/" + encodeURIComponent(photos[code])) : ""; }
  };
})();
