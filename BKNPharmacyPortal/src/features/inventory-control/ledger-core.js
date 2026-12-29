'use strict';

// Shared by the service worker and Inventory Control page.
(() => {
  const {STORES, LEGACY_STORE} = globalThis.BKNInventoryConfig;
  const STORE_UID = LEGACY_STORE.uid;
  const MOVEMENTS = {
    'INVENTORIES.GOODSRECEIVE': 'Goods receive',
    'INVENTORIES.TRANSFEROUT': 'Transfer out',
    'INVENTORIES.TRANSFERIN': 'Transfer in',
    'INVENTORIES.STOCKISSUE': 'Stock issue',
    'INVENTORIES.STOCKDISPENSE': 'Stock dispense',
    'PHARMACYMASTER.IPFILL': 'IP fill',
    'PHARMACYMASTER.CANCELDISPENSE': 'Cancel dispense',
    'COMMON.DISPENSERETURN': 'Dispense return',
    'INVENTORIES.VENDORRETURN': 'Vendor return',
    'INVENTORIES.STOCKADJUST': 'Stock adjustment',
    'INVENTORIES.STOCKTRANSFERRETURN': 'Transfer return',
    'INVENTORIES.MANUFACTURING': 'Manufacturing',
    'INVENTORIES.REPACKING': 'Repacking',
    'INVENTORIES.MANUFACUTINGREPACKING': 'Manufacturing / repacking',
    'INVENTORIES.CANCELTRANSFER': 'Cancel transfer',
  };
  const UID = /^[a-f0-9]{24}$/i;

  // ArcusAir's Stock Ledger calls this endpoint with the active user's IDs.
  async function listStores(headers, fetcher = fetch) {
    const response = await fetcher('https://arcusair.bdms.co.th/inventories/stores/byuser/', {
      method: 'POST', headers, credentials: 'omit', cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(30000),
      body: JSON.stringify({name: null, useruid: headers.useruid, transaction: null,
        departmentuid: headers.departmentuid, selectfields: '_id code name departmentuid'}),
    });
    if (!response.ok) throw Error(`Cannot load ArcusAir stores (HTTP ${response.status}). Check your signed-in session.`);
    const payload = await response.json();
    if (!Array.isArray(payload?.stores)) throw Error('Unexpected ArcusAir store response.');
    const stores = [];
    for (const definition of STORES) {
      const matches = payload.stores.filter(store => store.code === definition.code && UID.test(store._id || ''));
      const ids = new Set(matches.map(store => store._id.toLowerCase()));
      if (ids.size > 1) throw Error(`More than one ArcusAir store matches ${definition.code}.`);
      if (ids.size === 1) stores.push({...definition, uid: [...ids][0]});
    }
    if (new Set(stores.map(store => store.uid)).size !== stores.length) throw Error('ArcusAir returned the same UID for multiple pharmacy store codes.');
    return stores;
  }

  // Same read-only search used by ArcusAir's Item Master screen. Match the
  // pharmacy code exactly because the upstream search also returns partial hits.
  async function resolveItemMaster(drugCode, headers, fetcher = fetch) {
    if (typeof drugCode !== 'string' || !drugCode.trim() || drugCode.trim() === '-' || drugCode.length > 160 || /[\x00-\x1f\x7f]/.test(drugCode)) {
      throw Error('Choose a valid medicine code from the pharmacy database.');
    }
    const code = drugCode.trim();
    const limit = 30;
    const candidates = new Map();
    const seen = new Set();
    for (let page = 1; ; page++) {
      const response = await fetcher('https://arcusair.bdms.co.th/inventories/items/search/', {
        method: 'POST', headers, credentials: 'omit', cache: 'no-store', redirect: 'error',
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({code, name: '', itemtypeuid: null, includeinactive: true, page, limit, selectfields: '_id code name'}),
      });
      if (!response.ok) throw Error(`ArcusAir Item Master search failed (HTTP ${response.status}). Check your signed-in session.`);
      const payload = await response.json();
      if (!Array.isArray(payload?.items)) throw Error('Unexpected Item Master search response.');
      let added = 0;
      for (const item of payload.items) {
        if (!seen.has(item._id)) { seen.add(item._id); added++; }
        if (String(item.code).trim() !== code) continue;
        if (!UID.test(item._id || '')) throw Error(`Item Master returned an invalid UID for ${code}.`);
        candidates.set(item._id.toLowerCase(), {drugCode: code, itemMasterUid: item._id.toLowerCase(), name: item.name || ''});
      }
      if (candidates.size > 1) throw Error(`More than one ArcusAir item has code ${code}. Check its Item Master records.`);
      if (payload.items.length < limit) break;
      if (!added) throw Error('ArcusAir repeated an Item Master search page. Retry the lookup.');
    }
    if (candidates.size !== 1) throw Error(`No ArcusAir Item Master matched code ${code}. Check that the code exists in ArcusAir.`);
    return candidates.values().next().value;
  }

  async function movementId(parts) {
    // The server already accepts 24 hex characters for a movement key.
    // Hash the stable transaction fields instead of using ArcusAir's batch ID.
    const bytes = new TextEncoder().encode(JSON.stringify(parts));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest).slice(0, 12), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function normalizeLedger(response, itemMasterUid, store = LEGACY_STORE) {
    if (!Array.isArray(response?.ledgerdetails) || (response.patientorderdetails != null && !Array.isArray(response.patientorderdetails))) {
      throw new Error('Unexpected stock ledger response from ArcusAir.');
    }
    const orders = new Map();
    for (const item of response.patientorderdetails || []) {
      const reference = item.stockdispenseid;
      const order = item.patientordernmuber || item.patientordernumber;
      if (!reference || typeof order !== 'string' || !order.trim()) continue;
      if (!orders.has(reference)) orders.set(reference, new Set());
      orders.get(reference).add(order.trim());
    }
    return Promise.all(response.ledgerdetails.map(async item => {
      if (!UID.test(item._id || '') || item.itemmasteruid !== itemMasterUid ||
          !Number.isFinite(item.transactionquantity) || !Number.isFinite(Date.parse(item.transactionedat))) {
        throw new Error('ArcusAir returned an invalid or mismatched ledger movement.');
      }
      const reference = item.transactionrefuid || {};
      const referenceUid = typeof reference === 'string' ? reference : reference._id;
      const orderNumbers = [...(orders.get(referenceUid) || [])];
      const orderNumber = orderNumbers.length === 1 ? orderNumbers[0] : '';
      const movementType = item.transactiontype;
      const recordedAt = new Date(item.transactionedat).toISOString();
      const batchStockUid = item._id;
      const transactionRefItemUid = String(item.transactionrefitemuid || '');
      const id = await movementId([store.uid, itemMasterUid, batchStockUid, referenceUid || reference.sequencenumber || '',
        transactionRefItemUid, movementType, recordedAt]);
      return {
        id, batchStockUid, transactionRefItemUid, itemMasterUid, orderNumber, orderNumbers,
        storeUid: store.uid, storeCode: store.code, storeName: store.name,
        reference: reference.sequencenumber || '', recordedAt,
        movementType, movementLabel: MOVEMENTS[movementType] || movementType,
        quantity: item.transactionquantity, batchId: item.batchid || '',
        signable: Object.hasOwn(MOVEMENTS, movementType),
      };
    }));
  }

  function stockScope({ itemMasterUid, from, to, store = LEGACY_STORE, since }) {
    if (!UID.test(itemMasterUid || '') || !/^\d{4}-\d{2}-\d{2}$/.test(from || '') ||
        !/^\d{4}-\d{2}-\d{2}$/.test(to || '') || from > to) throw Error('Invalid medicine UID or date range.');
    if (!UID.test(store?.uid || '') || !STORES.some(option => option.code === store.code)) throw Error('Choose a valid ArcusAir pharmacy store.');
    let fromdate = new Date(`${from}T00:00:00+07:00`).toISOString();
    const todate = new Date(`${to}T23:59:59.999+07:00`).toISOString();
    if (since !== undefined) {
      const time = Date.parse(since);
      if (!Number.isFinite(time) || time < Date.parse(fromdate) || time > Date.parse(todate)) {
        throw Error('Invalid ledger refresh time.');
      }
      fromdate = new Date(time).toISOString();
    }
    return {storeuid: store.uid, itemmasteruid: itemMasterUid, fromdate, todate};
  }

  async function fetchStockBalance(options, headers, fetcher = fetch) {
    const response = await fetcher('https://arcusair.bdms.co.th/inventories/stockledger/openingandclosingstock', {
      method: 'POST', headers, credentials: 'omit', cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(30000), body: JSON.stringify(stockScope(options)),
    });
    if (!response.ok) throw Error(`ArcusAir balance request failed (HTTP ${response.status}). Check your signed-in session.`);
    const balance = await response.json();
    return {
      openingStock: Number.isFinite(balance?.openingstock) ? balance.openingstock : null,
      closingStock: Number.isFinite(balance?.closingstock) ? balance.closingstock : null,
    };
  }

  async function fetchStoreBins({itemMasterUid, store}, headers, fetcher = fetch) {
    if (!UID.test(itemMasterUid || '') || !UID.test(store?.uid || '') || !STORES.some(option => option.code === store.code)) {
      throw Error('Choose a valid medicine and pharmacy store.');
    }
    // The Stock Transfer screen requests the Item Master bin for its source store.
    const response = await fetcher('https://arcusair.bdms.co.th/inventories/items/binsearch', {
      method: 'POST', headers, credentials: 'omit', cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(30000), body: JSON.stringify({fromstoreuid: store.uid, itemmasteruid: itemMasterUid}),
    });
    if (!response.ok) throw Error(`ArcusAir bin lookup failed (HTTP ${response.status}).`);
    const payload = await response.json();
    if (!Array.isArray(payload?.binlocation)) throw Error('Unexpected ArcusAir store bin response.');
    const bins = new Set();
    for (const location of payload.binlocation) {
      if (!location || typeof location !== 'object' || !Object.hasOwn(location, 'storebinsdetails')) throw Error('Unexpected ArcusAir bin location.');
      const detail = location.storebinsdetails;
      if (!detail) continue;
      if (typeof detail.name !== 'string' || !detail.name.trim()) throw Error('ArcusAir returned an invalid store bin.');
      bins.add(detail.name.trim());
    }
    return [...bins].sort((a, b) => a.localeCompare(b, undefined, {numeric: true}));
  }

  async function fetchLedger({itemMasterUid, from, to, store = LEGACY_STORE, since}, headers, fetcher = fetch) {
    const scope = stockScope({itemMasterUid, from, to, store, since});
    const rows = [];
    const pages = new Set();
    const limit = 30;
    for (let page = 1; ; page++) {
      const response = await fetcher('https://arcusair.bdms.co.th/inventories/stockledger/getdetail', {
        method: 'POST', headers, credentials: 'omit', cache: 'no-store', redirect: 'error',
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({ ...scope, page, limit, transactiontype: Object.keys(MOVEMENTS) }),
      });
      if (!response.ok) throw Error(`ArcusAir ledger request failed (HTTP ${response.status}). Check your signed-in session.`);
      const payload = await response.json();
      const entries = await normalizeLedger(payload, itemMasterUid, store);
      const signature = entries.map(row => row.id).join(',');
      if (entries.length && pages.has(signature)) throw Error('ArcusAir repeated a ledger page. Try a narrower date range.');
      pages.add(signature);
      rows.push(...entries);
      if (entries.length < limit) break;
    }
    if (rows.length) {
      let stockInHand = null;
      try {
        const balance = await fetchStockBalance({itemMasterUid, from, to, store, since}, headers, fetcher);
        stockInHand = balance.openingStock;
      } catch (_) { /* Keep movements available if the balance endpoint fails. */ }
      // ArcusAir accumulates movements in API order, including same-time batches.
      // Calculate before medicines are merged and orders are filtered.
      for (const row of rows) {
        if (stockInHand !== null) stockInHand += row.quantity;
        row.stockInHand = stockInHand;
      }
    }
    return markAmbiguous(rows);
  }

  function markAmbiguous(rows) {
    // Preserve even indistinguishable source rows for reconciliation. They
    // cannot be acknowledged independently until ArcusAir identifies them.
    const counts = new Map();
    for (const row of rows) counts.set(row.id, (counts.get(row.id) || 0) + 1);
    for (const row of rows) {
      row.signable = Object.hasOwn(MOVEMENTS, row.movementType);
      if (counts.get(row.id) > 1) {
        row.identityAmbiguous = true;
        row.signable = false;
      }
    }
    return rows;
  }

  globalThis.BKNInventoryLedger = { STORE_UID, MOVEMENTS, normalizeLedger, fetchLedger, fetchStockBalance, fetchStoreBins, resolveItemMaster, listStores, markAmbiguous };
})();
