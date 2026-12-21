'use strict';

(() => {
  const {LEGACY_STORE, PRESET_MEDICINES} = window.BKNInventoryConfig;
  async function request(action, fields = {}) {
    const response = await BKNData.serverFetch('/api/inventory-control', {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({action, ...fields}),
    });
    if (!response.ok || !response.json?.ok) {
      throw Error(response.status === 404
        ? 'Inventory Control API is unavailable. Update and restart the pharmacy server.'
        : response.json?.error || response.error || `Pharmacy server request failed (${response.status}).`);
    }
    return response.json;
  }

  async function listDrugs() {
    const response = await BKNData.serverFetch('/api/medication-db');
    if (!response.ok || !response.json || Array.isArray(response.json)) throw Error('Unable to load the pharmacy medicine database.');
    const base = await BKNData.getServerUrl();
    const drugs = Object.entries(response.json)
      .filter(([, item]) => typeof item?.name === 'string' && item.name.trim())
      .map(([code, item]) => ({code, name: item.name, unit: item.base_uom || '',
        image: item.has_image ? `${base}/med-image/${encodeURIComponent(code)}?size=512` : ''}));
    for (const item of PRESET_MEDICINES) if (!drugs.some(drug => drug.code === item.code)) drugs.push({...item});
    return drugs.sort((a, b) => a.name.localeCompare(b.name));
  }

  async function readState(from, to) {
    return request('read', {from, to});
  }

  async function readHistory(from, to) {
    const result = await request('history', {from, to});
    if (!result.assignments || typeof result.assignments !== 'object' || Array.isArray(result.assignments)) {
      throw Error('Unexpected preparation history response. Refresh the log.');
    }
    return Object.values(result.assignments);
  }

  async function listStores() {
    const response = await chrome.runtime.sendMessage({type: 'INVENTORY_STORE_LIST'});
    if (!response?.ok || !Array.isArray(response.stores)) throw Error(response?.error || 'Unable to load your ArcusAir pharmacy stores.');
    return response.stores;
  }

  async function linkDrug(drugCode) {
    const response = await chrome.runtime.sendMessage({type: 'INVENTORY_ITEM_RESOLVE', drugCode});
    if (!response?.ok) throw Error(response?.error || 'Unable to find the medicine in ArcusAir Item Master.');
    const item = response.item;
    if (item?.drugCode !== drugCode || !/^[a-f0-9]{24}$/.test(item.itemMasterUid || '')) {
      throw Error('ArcusAir Item Master did not return the selected medicine code.');
    }
    const result = await request('link', {drugCode, itemMasterUid: item.itemMasterUid});
    if (result.mappings?.[drugCode] !== item.itemMasterUid) throw Error('The pharmacy server did not confirm the medicine link. Please retry.');
    return result;
  }

  function matchesAssignment(row, assignment) {
    return (assignment.storeUid || LEGACY_STORE.uid) === (row.storeUid || LEGACY_STORE.uid) &&
      ['itemMasterUid', 'drugCode', 'orderNumber', 'quantity', 'movementType', 'recordedAt'].every(key => assignment[key] === row[key]);
  }

  async function getLedger({drugs, from, to, store = LEGACY_STORE, onProgress}) {
    const rows = [];
    const state = await readState(from, to);
    if (!state.storeSelection || !state.movementSignoff) throw Error('Restart the updated pharmacy server to enable movement sign-off.');
    // Fetch in small groups so the 17-drug preset does not require a long
    // serial wait or send all requests to ArcusAir simultaneously.
    for (let offset = 0; offset < drugs.length; offset += 4) {
      const batch = await Promise.all(drugs.slice(offset, offset + 4).map(async drug => {
        const response = await chrome.runtime.sendMessage({type: 'INVENTORY_LEDGER_FETCH', itemMasterUid: drug.itemMasterUid, from, to, store});
        if (!response?.ok || !Array.isArray(response.rows)) throw Error(`${drug.name}: ${response?.error || 'Unable to load stock ledger.'}`);
        return response.rows.map(row => {
          if (row.storeUid !== store.uid || row.storeCode !== store.code) throw Error('ArcusAir returned a movement for the wrong store.');
          return {...row, drugCode: drug.code, drugName: drug.name, unit: drug.unit, image: drug.image};
        });
      }));
      rows.push(...batch.flat());
      onProgress?.(Math.min(offset + 4, drugs.length), drugs.length);
    }
    // Read shared acknowledgements again after the upstream requests complete.
    const latestState = await readState(from, to);
    // Earlier versions used a stock-batch ID for sign-offs. Preserve a legacy
    // acknowledgement only when its recorded details match exactly one movement.
    const legacyMatches = new Map();
    for (const row of rows) {
      const legacy = latestState.assignments[row.batchStockUid];
      if (legacy && matchesAssignment(row, legacy)) {
        legacyMatches.set(row.batchStockUid, (legacyMatches.get(row.batchStockUid) || 0) + 1);
      }
    }
    for (const row of rows) {
      if (latestState.mappings[row.drugCode] !== row.itemMasterUid) throw Error('A medicine UID link changed. Reload Inventory Control.');
      row.assignment = latestState.assignments[row.id] || null;
      if (row.assignment && !matchesAssignment(row, row.assignment)) {
        throw Error('An existing sign-off no longer matches its stock movement. Reload the ledger and check the record.');
      }
      const legacy = latestState.assignments[row.batchStockUid];
      if (!row.assignment && legacy && matchesAssignment(row, legacy)) {
        if (legacyMatches.get(row.batchStockUid) === 1) row.assignment = legacy;
        else row.identityAmbiguous = true;
      }
      if (row.identityAmbiguous) {
        row.assignment = null;
        row.signable = false;
      }
    }
    return rows.sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt));
  }

  async function signOff({orderNumber, rows, staffName}) {
    const result = await request('sign-movement', {orderNumber, staffName, lines: rows.map(row => ({
      id: row.id, itemMasterUid: row.itemMasterUid, drugCode: row.drugCode, orderNumber: row.orderNumber,
      quantity: row.quantity, movementType: row.movementType, recordedAt: row.recordedAt,
      drugName: row.drugName, unit: row.unit, reference: row.reference, batchId: row.batchId, movementLabel: row.movementLabel,
      storeUid: row.storeUid, storeCode: row.storeCode,
    }))});
    for (const row of rows) {
      const assignment = result.assignments?.[row.id];
      if (assignment?.orderNumber !== orderNumber || assignment.staffName !== staffName.trim() || assignment.storeUid !== row.storeUid) {
        throw Error('Sign-off confirmation did not match the selected movements. Refresh and retry.');
      }
    }
    return result.assignments;
  }

  window.BKNInventoryData = {listDrugs, readState, readHistory, listStores, linkDrug, getLedger, signOff};
})();
