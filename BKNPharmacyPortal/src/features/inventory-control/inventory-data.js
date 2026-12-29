'use strict';

(() => {
  const {LEGACY_STORE, PRESET_MEDICINES} = window.BKNInventoryConfig;
  const binCollator = new Intl.Collator('en', {numeric: true, sensitivity: 'base'});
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
    // The server can omit zero milliseconds when serializing cached UTC times.
    return (assignment.storeUid || LEGACY_STORE.uid) === (row.storeUid || LEGACY_STORE.uid) &&
      Date.parse(assignment.recordedAt) === Date.parse(row.recordedAt) &&
      ['itemMasterUid', 'drugCode', 'orderNumber', 'quantity', 'movementType'].every(key => assignment[key] === row[key]);
  }

  async function getStockBalance({itemMasterUid, date, store}) {
    const response = await chrome.runtime.sendMessage({type: 'INVENTORY_BALANCE_FETCH', itemMasterUid, from: date, to: date, store});
    if (!response?.ok) throw Error(response?.error || 'Unable to load stock balance.');
    if (!Number.isFinite(response.balance?.closingStock)) throw Error('ArcusAir did not return a closing stock quantity.');
    return response.balance.closingStock;
  }

  async function getStoreBins({store, drugs, onProgress}) {
    const records = Object.create(null);
    let warning = '';
    try {
      const saved = await request('read-store-bins', {storeCode: store.code, drugCodes: drugs.map(drug => drug.code)});
      Object.assign(records, saved.records || {});
    } catch (error) {
      warning = 'Store bin database unavailable. ' + error.message;
    }
    const oneDay = 24 * 60 * 60 * 1000;
    const pending = drugs.filter(drug => {
      const record = records[drug.code];
      if (record?.source === 'ArcusAir' && (record.storeUid !== store.uid || (drug.itemMasterUid && record.itemMasterUid !== drug.itemMasterUid))) {
        delete records[drug.code];
      }
      const current = records[drug.code];
      return drug.itemMasterUid && !(current?.source === 'ArcusAir' && Date.now() - Date.parse(current.observedAt) < oneDay);
    });
    const updated = [];
    let unavailable = 0;
    for (let offset = 0; offset < pending.length; offset += 4) {
      await Promise.all(pending.slice(offset, offset + 4).map(async drug => {
        try {
          const result = await chrome.runtime.sendMessage({type: 'INVENTORY_BIN_FETCH', itemMasterUid: drug.itemMasterUid, store});
          if (!result?.ok || !Array.isArray(result.bins)) throw Error('Store bin lookup unavailable.');
          updated.push({drugCode: drug.code, itemMasterUid: drug.itemMasterUid, bins: result.bins});
          records[drug.code] = {bins: result.bins, source: 'ArcusAir', observedAt: new Date().toISOString(), itemMasterUid: drug.itemMasterUid, storeUid: store.uid};
        } catch (_) { unavailable++; }
      }));
      onProgress?.(Math.min(offset + 4, pending.length), pending.length);
    }
    if (updated.length) {
      try {
        const saved = await request('save-store-bins', {storeCode: store.code, storeUid: store.uid, lines: updated});
        Object.assign(records, saved.records || {});
      } catch (error) {
        warning = 'Unable to save store bin updates. ' + error.message;
      }
    }
    if (unavailable) warning = [warning, `${unavailable} live bin lookup(s) unavailable.`].filter(Boolean).join(' ');
    return {records, warning};
  }

  function orderedBins(record) {
    return Array.isArray(record?.bins) ? [...record.bins].sort(binCollator.compare) : [];
  }

  function compareStoreBins(left, right) {
    const first = orderedBins(left)[0];
    const second = orderedBins(right)[0];
    if (!first || !second) return Number(!first) - Number(!second);
    return binCollator.compare(first, second);
  }

  function storeBinLabel(record) {
    if (!Array.isArray(record?.bins)) return {text: 'Store bin —', title: 'No bin record for this medicine in the selected store.'};
    const reported = record.source !== 'ArcusAir';
    const names = record.bins.length ? orderedBins(record).join(' / ') : 'Unassigned';
    return {text: `Store bin ${names}${reported ? ' · report' : ''}`,
      title: [record.source, record.observedAt].filter(Boolean).join(' · ')};
  }

  async function submitBalance(snapshot) {
    const result = await request('submit-balance', snapshot);
    if (result.snapshot?.snapshotId !== snapshot.snapshotId || !['pending', 'approved'].includes(result.snapshot.status)) {
      throw Error('The pharmacy server did not confirm the balance snapshot. Retry submission.');
    }
    return result.snapshot;
  }

  async function balanceHistory(filters) {
    const result = await request('balance-history', filters);
    if (!Array.isArray(result.snapshots)) throw Error('Unable to load balance records.');
    return result.snapshots;
  }

  async function balanceSnapshot(snapshotId, balanceDate) {
    const result = await request('balance-snapshot', {snapshotId, balanceDate});
    if (result.snapshot?.snapshotId !== snapshotId || !Array.isArray(result.snapshot.lines)) throw Error('Unable to load the balance snapshot.');
    return result.snapshot;
  }

  async function approveBalance(snapshotId, balanceDate, pharmacistName) {
    const result = await request('approve-balance', {snapshotId, balanceDate, pharmacistName});
    if (result.snapshot?.snapshotId !== snapshotId || result.snapshot.status !== 'approved' || result.snapshot.approvedBy !== pharmacistName) {
      throw Error('The pharmacy server did not confirm approval. Refresh and retry.');
    }
    return result.snapshot;
  }

  async function listPharmacists() {
    const response = await BKNData.serverFetch('/api/iv-staff');
    if (!response.ok || !Array.isArray(response.json)) throw Error('Unable to load the pharmacy staff directory.');
    return [...new Set(response.json.filter(person => typeof person?.name === 'string' && String(person.role || '').trim().toLowerCase() === 'pharmacist')
      .map(person => person.name))].sort((a, b) => a.localeCompare(b));
  }

  async function fetchMovements(drug, store, window) {
    const response = await chrome.runtime.sendMessage({
      type: 'INVENTORY_LEDGER_FETCH', itemMasterUid: drug.itemMasterUid, store, ...window,
    });
    if (!response?.ok || !Array.isArray(response.rows)) throw Error(`${drug.name}: ${response?.error || 'Unable to load stock ledger.'}`);
    return response.rows;
  }

  async function syncMedicine(drug, store, from, to, full) {
    const scope = {drugCode: drug.code, itemMasterUid: drug.itemMasterUid, storeCode: store.code, storeUid: store.uid, from, to, full};
    let result = await request('ledger-plan', scope);
    if (result.windows.length) {
      const batches = [];
      for (const window of result.windows) {
        batches.push({window, rows: await fetchMovements(drug, store, window)});
      }
      result = await request('ledger-save', {...scope, startedAt: result.startedAt, revision: result.revision, batches});
    }
    if (!Array.isArray(result.rows) || result.windows.length) throw Error('Incomplete ledger response. Refresh again.');
    window.BKNInventoryLedger.markAmbiguous(result.rows);
    return result;
  }

  async function getLedger({drugs, from, to, store = LEGACY_STORE, onProgress, onSync, full = false}) {
    const rows = [];
    const syncTimes = [];
    const state = await readState(from, to);
    if (!state.storeSelection || !state.movementSignoff) throw Error('Restart the updated pharmacy server to enable movement sign-off.');
    // Fetch in small groups so the 17-drug preset does not require a long
    // serial wait or send all requests to ArcusAir simultaneously.
    for (let offset = 0; offset < drugs.length; offset += 4) {
      const batch = await Promise.all(drugs.slice(offset, offset + 4).map(async drug => {
        const result = state.ledgerSync
          ? await syncMedicine(drug, store, from, to, full)
          : {rows: await fetchMovements(drug, store, {from, to})};
        if (result.syncedAt) syncTimes.push({name: drug.name, time: result.syncedAt});
        return result.rows.map(row => {
          if (row.storeUid !== store.uid || row.storeCode !== store.code || row.itemMasterUid !== drug.itemMasterUid) {
            throw Error('Ledger movement does not match the selected store and medicine.');
          }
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
        row.signoffMismatch = true;
        row.assignment = null;
        row.signable = false;
        continue;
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
    onSync?.(syncTimes);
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

  window.BKNInventoryData = {listDrugs, readState, readHistory, listStores, linkDrug, getStockBalance, getStoreBins, storeBinLabel, compareStoreBins, submitBalance, balanceHistory,
    balanceSnapshot, approveBalance, listPharmacists, getLedger, signOff};
})();
