'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
require('../src/features/inventory-control/inventory-config.js');
require('../src/features/inventory-control/ledger-core.js');
const {normalizeLedger, fetchLedger, fetchStockBalance, fetchStoreBins, resolveItemMaster, listStores, STORE_UID} = globalThis.BKNInventoryLedger;
const config = globalThis.BKNInventoryConfig;

const itemMasterUid = 'a'.repeat(24);
const ref = 'b'.repeat(24);
const order = 'I2612200001';
function movement(id, transactiontype = 'INVENTORIES.STOCKDISPENSE', transactionquantity = -1) {
  return {_id: id.toString(16).padStart(24, '0'), itemmasteruid: itemMasterUid,
    transactionrefitemuid: (id + 1000).toString(16).padStart(24, '0'),
    transactionedat: '2026-12-20T02:10:00.000Z', transactiontype, transactionquantity,
    transactionrefuid: {_id: ref, sequencenumber: 'STD-TEST'}, batchid: 'TEST-BATCH', patientmrn: 'PRIVATE'};
}
function response(ledgerdetails, patientorderdetails = [{stockdispenseid: ref, patientordernmuber: order}]) {
  return {ledgerdetails, patientorderdetails, grn: []};
}

test('stock ledger joins the misspelled prescription field and preserves movement direction', async () => {
  const rows = await normalizeLedger(response([movement(1), movement(2, 'COMMON.DISPENSERETURN', 2)]), itemMasterUid);
  assert.equal(rows[0].orderNumber, order);
  assert.equal(rows[0].quantity, -1);
  assert.equal(rows[0].signable, true);
  assert.equal(rows[1].quantity, 2);
  assert.equal(rows[1].signable, true);
  assert.equal('patientmrn' in rows[0], false);
  const ambiguous = (await normalizeLedger(response([movement(3)], [{stockdispenseid: ref, patientordernmuber: order},
    {stockdispenseid: ref, patientordernmuber: 'I2612200002'}]), itemMasterUid))[0];
  assert.equal(ambiguous.signable, true);
  assert.equal(ambiguous.orderNumbers.length, 2);
  assert.equal((await normalizeLedger(response([movement(4)], []), itemMasterUid))[0].signable, true);
  await assert.rejects(normalizeLedger(response([movement(1)]), 'c'.repeat(24)), /mismatched/);
});

test('all twelve movements survive even though only four stock-batch IDs exist', async () => {
  const batches = [1, 2, 3, 2, 3, 3, 3, 2, 2, 4, 4, 4];
  const quantities = [-1, -4, 4, 6, -1, -2, -1, -4, -2, -1, -3, -1];
  const movements = quantities.map((quantity, index) => ({
    ...movement(index + 1, quantity < 0 ? 'INVENTORIES.STOCKDISPENSE' : 'COMMON.DISPENSERETURN', quantity),
    _id: batches[index].toString(16).padStart(24, '0'), batchid: 'BATCH-' + batches[index],
  }));
  // The same order/ref can dispense from two batches at the same time.
  movements[9].transactionrefitemuid = movements[8].transactionrefitemuid;
  const read = async () => fetchLedger({itemMasterUid, from: '2026-12-20', to: '2026-12-20'}, {},
    async url => ({ok: true, json: async () => url.endsWith('/openingandclosingstock')
      ? {openingstock: 15, closingstock: 5} : response(movements)}));
  const rows = await read();
  assert.equal(rows.length, 12);
  assert.equal(new Set(rows.map(row => row.batchStockUid)).size, 4);
  assert.equal(new Set(rows.map(row => row.id)).size, 12);
  assert.ok(rows.every(row => /^[a-f0-9]{24}$/.test(row.id)));
  assert.equal(rows.filter(row => row.signable).length, 12);
  assert.equal(rows.reduce((sum, row) => sum + row.quantity, 0), -10);
  assert.deepEqual(rows.map(row => row.stockInHand), [14, 10, 14, 20, 19, 17, 16, 12, 10, 9, 6, 5]);
  assert.deepEqual((await read()).map(row => row.id), rows.map(row => row.id));
});

test('indistinguishable source rows remain visible but cannot share a sign-off', async () => {
  const item = movement(1);
  const rows = await fetchLedger({itemMasterUid, from: '2026-12-20', to: '2026-12-20'}, {},
    async () => ({ok: true, json: async () => response([item, {...item}])}));
  assert.equal(rows.length, 2);
  assert.equal(rows[0].id, rows[1].id);
  assert.ok(rows.every(row => row.identityAmbiguous && !row.signable));
});

test('refresh sends only the server-planned window and joins current sign-offs to cached movements', async () => {
  const store = config.LEGACY_STORE;
  const from = '2026-12-20', to = from;
  const since = '2026-12-20T02:05:00.000Z';
  const old = {...movement(1), transactionedat: '2026-12-20T01:00:00.000Z'};
  const [cached] = await normalizeLedger(response([old]), itemMasterUid);
  // Cached UTC timestamps can omit the zero milliseconds saved in sign-offs.
  const stored = {...cached, recordedAt: cached.recordedAt.replace('.000Z', 'Z')};
  const state = {ledgerSync: true, storeSelection: true, movementSignoff: true, mappings: {TEST: itemMasterUid}, assignments: {}};
  const calls = [];
  const syncedAt = '2026-12-20T02:12:00Z';
  const context = {
    window: {BKNInventoryConfig: config, BKNInventoryLedger: globalThis.BKNInventoryLedger},
    BKNData: {serverFetch: async (_, options) => {
      const body = JSON.parse(options.body);
      if (body.action === 'ledger-plan') return {ok: true, json: {ok: true, windows: [{from, to, since}], revision: 1, startedAt: syncedAt}};
      if (body.action === 'ledger-save') {
        assert.equal(body.revision, 1);
        assert.equal(body.batches[0].rows.length, 1);
        state.assignments[cached.id] = {...cached, drugCode: 'TEST', staffName: 'Synthetic Staff'};
        return {ok: true, json: {ok: true, windows: [], rows: [stored, ...body.batches[0].rows], syncedAt}};
      }
      return {ok: true, json: {ok: true, ...state}};
    }},
    chrome: {runtime: {sendMessage: async msg => {
      const rows = await fetchLedger(msg, {}, async (url, options) => {
        calls.push(JSON.parse(options.body).fromdate);
        return {ok: true, json: async () => url.endsWith('/openingandclosingstock') ? {openingstock: 9} : response([movement(2)])};
      });
      return {ok: true, rows};
    }}},
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/features/inventory-control/inventory-data.js'), 'utf8'), context);
  let times;
  const options = {
    drugs: [{code: 'TEST', name: 'Test medicine', itemMasterUid}], store, from, to, onSync: value => { times = value; },
  };
  const rows = await context.window.BKNInventoryData.getLedger(options);
  assert.deepEqual(calls, [since, since]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].assignment.staffName, 'Synthetic Staff');
  assert.equal(rows[1].stockInHand, 8);
  assert.equal(times[0].time, syncedAt);

  stored.quantity = -2;
  const changed = await context.window.BKNInventoryData.getLedger(options);
  assert.equal(changed[0].signoffMismatch, true);
  assert.equal(changed[0].signable, false);
  assert.equal(changed[0].assignment, null);
  assert.equal(changed[1].signable, true);
});

test('legacy batch sign-offs attach only to an exact matching movement', async () => {
  const first = movement(1), second = {...movement(2), _id: first._id, transactionquantity: -2,
    transactionedat: '2026-12-20T01:00:00.000Z'};
  let ledgerRows = await normalizeLedger(response([first, second]), itemMasterUid);
  const signed = {...ledgerRows[1], id: first._id, drugCode: 'TEST', staffName: 'Synthetic Staff', signedAt: '2026-12-20T04:00:00Z'};
  const state = {storeSelection: true, movementSignoff: true, mappings: {TEST: itemMasterUid}, assignments: {[first._id]: signed}};
  const context = {
    window: {BKNInventoryConfig: config}, BKNData: {serverFetch: async () => ({ok: true, json: {ok: true, ...state}})},
    chrome: {runtime: {sendMessage: async () => ({ok: true, rows: ledgerRows})}},
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/features/inventory-control/inventory-data.js'), 'utf-8'), context);
  const options = {drugs: [{code: 'TEST', name: 'Test medicine', itemMasterUid}], from: '2026-12-20', to: '2026-12-20'};
  const rows = await context.window.BKNInventoryData.getLedger(options);
  assert.deepEqual(Array.from(rows, row => row.recordedAt), [second.transactionedat, first.transactionedat]);
  assert.equal(rows[0].assignment.staffName, 'Synthetic Staff');
  assert.equal(rows[1].assignment, null);
  // Same batch, prescription, quantity and timestamp cannot be reliably
  // distinguished by a legacy acknowledgement which omitted the reference item.
  ledgerRows = await normalizeLedger(response([second, {...second, transactionrefitemuid: 'c'.repeat(24)}]), itemMasterUid);
  const ambiguous = await context.window.BKNInventoryData.getLedger(options);
  assert.ok(ambiguous.every(row => row.identityAmbiguous && !row.signable && !row.assignment));
});

test('fetches each page with correct Bangkok boundaries and the supplied store', async () => {
  const requests = [];
  const balanceRequests = [];
  const rows = await fetchLedger({itemMasterUid, from: '2026-12-20', to: '2026-12-20'}, {'incus-token': 'TEST'}, async (url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(options.headers['incus-token'], 'TEST');
    assert.equal(body.storeuid, STORE_UID);
    assert.equal(body.fromdate, '2026-12-19T17:00:00.000Z');
    assert.equal(body.todate, '2026-12-20T16:59:59.999Z');
    if (url.endsWith('/openingandclosingstock')) {
      balanceRequests.push(body);
      return {ok: true, json: async () => ({openingstock: 31, closingstock: 0})};
    }
    requests.push(body);
    assert.equal(url, 'https://arcusair.bdms.co.th/inventories/stockledger/getdetail');
    const movements = body.page === 1 ? Array.from({length: 30}, (_, i) => movement(i + 1)) : [movement(31)];
    return {ok: true, json: async () => response(movements)};
  });
  assert.equal(rows.length, 31);
  assert.deepEqual(requests.map(body => body.page), [1, 2]);
  assert.deepEqual(balanceRequests, [{storeuid: STORE_UID, itemmasteruid: itemMasterUid,
    fromdate: '2026-12-19T17:00:00.000Z', todate: '2026-12-20T16:59:59.999Z'}]);
  assert.equal(rows[29].stockInHand, 1);
  assert.equal(rows[30].stockInHand, 0);
});

test('missing opening stock leaves balances unknown while retaining movements', async () => {
  const rows = await fetchLedger({itemMasterUid, from: '2026-12-20', to: '2026-12-20'}, {}, async url => {
    if (url.endsWith('/openingandclosingstock')) return {ok: false, status: 503};
    return {ok: true, json: async () => response([movement(1)])};
  });
  assert.equal(rows[0].stockInHand, null);
  assert.equal(rows[0].signable, true);
});

test('closing stock is available without a movement ledger and preserves zero or unknown balances', async () => {
  const store = {...config.STORES[1], uid: 'c'.repeat(24)};
  const options = {itemMasterUid, from: '2026-12-21', to: '2026-12-21', store};
  const fetchBalance = payload => async (url, request) => {
    assert.equal(url, 'https://arcusair.bdms.co.th/inventories/stockledger/openingandclosingstock');
    assert.deepEqual(JSON.parse(request.body), {storeuid: store.uid, itemmasteruid: itemMasterUid,
      fromdate: '2026-12-20T17:00:00.000Z', todate: '2026-12-21T16:59:59.999Z'});
    return {ok: true, json: async () => payload};
  };
  assert.deepEqual(await fetchStockBalance(options, {}, fetchBalance({openingstock: 5, closingstock: 5})), {openingStock: 5, closingStock: 5});
  assert.equal((await fetchStockBalance(options, {}, fetchBalance({openingstock: 0, closingstock: 0}))).closingStock, 0);
  assert.equal((await fetchStockBalance(options, {}, fetchBalance({openingstock: 0}))).closingStock, null);
  await assert.rejects(fetchStockBalance(options, {}, async () => ({ok: false, status: 401})), /401/);
});

test('store bin lookup uses the selected store and preserves an explicitly empty bin list', async () => {
  const store = {...config.STORES[1], uid: 'c'.repeat(24)};
  const lookup = payload => async (url, options) => {
    assert.equal(url, 'https://arcusair.bdms.co.th/inventories/items/binsearch');
    assert.deepEqual(JSON.parse(options.body), {fromstoreuid: store.uid, itemmasteruid: itemMasterUid});
    return {ok: true, json: async () => payload};
  };
  assert.deepEqual(await fetchStoreBins({store, itemMasterUid}, {}, lookup({binlocation: [
    {storebinsdetails: {name:'A-10'}}, {storebinsdetails: {name:'A-2'}}, {storebinsdetails: {name:'A-10'}}]})), ['A-2', 'A-10']);
  assert.deepEqual(await fetchStoreBins({store, itemMasterUid}, {}, lookup({binlocation: []})), []);
  await assert.rejects(fetchStoreBins({store, itemMasterUid}, {}, lookup({})), /Unexpected/);
});

test('bin lookup caches successful live records and keeps report bins when a lookup fails', async () => {
  const store = config.LEGACY_STORE;
  const known = {bins: ['G-1'], source: 'ArcusAir', observedAt: new Date().toISOString(), storeUid: store.uid, itemMasterUid};
  const reported = {bins: ['R-2'], source: 'RT_COMMON_917', observedAt: '2026-12-10T00:00:00Z'};
  const requests = [];
  const calls = [];
  const context = {window: {BKNInventoryConfig: config}, BKNData: {serverFetch: async (_, options) => {
    const body = JSON.parse(options.body);
    requests.push(body);
    return {ok: true, json: {ok: true, records: body.action === 'read-store-bins' ? {KNOWN: known, REPORT: reported} : {NEW: {bins: [], source: 'ArcusAir'}}}};
  }}, chrome: {runtime: {sendMessage: async msg => {
    calls.push(msg);
    return msg.itemMasterUid === 'c'.repeat(24) ? {ok:false} : {ok:true,bins:[]};
  }}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/features/inventory-control/inventory-data.js'), 'utf8'), context);
  const drugs = [{code:'KNOWN',itemMasterUid}, {code:'REPORT',itemMasterUid:'c'.repeat(24)}, {code:'NEW',itemMasterUid:'d'.repeat(24)}];
  const result = await context.window.BKNInventoryData.getStoreBins({store,drugs});
  assert.equal(calls.length, 2);
  assert.equal(calls[0].store.code, '48PH4');
  assert.deepEqual(result.records.REPORT, reported);
  assert.deepEqual(result.records.NEW.bins, []);
  assert.deepEqual(requests[1].lines.map(line => line.drugCode), ['NEW']);
  assert.match(context.window.BKNInventoryData.storeBinLabel(result.records.NEW).text, /Unassigned/);
});

test('bin ordering follows natural shelf numbers and puts unassigned medicines last', () => {
  const context = {window: {BKNInventoryConfig: config}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/features/inventory-control/inventory-data.js'), 'utf8'), context);
  const {compareStoreBins, storeBinLabel} = context.window.BKNInventoryData;
  const labels = ['CS-A-10', '16-C-1', 'CS-A-2', '16-B-7', 'CS-A-1'];
  const records = [{bins: []}, ...labels.map(bin => ({bins: [bin]})), {bins: ['CS-A-10', 'CS-A-3']}];
  records.sort(compareStoreBins);
  assert.deepEqual(records.map(record => record.bins.join('/')), ['16-B-7', '16-C-1', 'CS-A-1', 'CS-A-2', 'CS-A-10/CS-A-3', 'CS-A-10', '']);
  assert.match(storeBinLabel({bins: ['CS-A-10', 'CS-A-3']}).text, /CS-A-3 \/ CS-A-10/);
  assert.ok(compareStoreBins(undefined, {bins: ['CS-A-1']}) > 0);
});

test('Item Master matches only the exact pharmacy code and returns the Arcus UID', async () => {
  const result = await resolveItemMaster('12345', {'incus-token': 'TEST'}, async (url, options) => {
    assert.equal(url, 'https://arcusair.bdms.co.th/inventories/items/search/');
    assert.equal(options.headers['incus-token'], 'TEST');
    const query = JSON.parse(options.body);
    assert.equal(query.code, '12345');
    assert.equal(query.page, 1);
    assert.equal(query.selectfields, '_id code name');
    return {ok: true, json: async () => ({items: [
      {code: '123450', _id: 'c'.repeat(24), name: 'Partial match'},
      {code: '12345', _id: itemMasterUid, name: 'Exact medicine'},
    ]})};
  });
  assert.deepEqual(result, {drugCode: '12345', itemMasterUid, name: 'Exact medicine'});
});

test('Item Master never selects an ambiguous or unrelated UID', async () => {
  const reply = items => async () => ({ok: true, json: async () => ({items})});
  await assert.rejects(resolveItemMaster('12345', {}, reply([
    {code: '12345', _id: itemMasterUid}, {code: '12345', _id: 'b'.repeat(24)},
  ])), /More than one/);
  await assert.rejects(resolveItemMaster('12345', {}, reply([{code: '123450', _id: itemMasterUid}])), /No ArcusAir Item Master/);
});

test('Narcotic preset contains all 17 distinct supplied item codes', () => {
  assert.equal(config.NARCOTIC_CODES.length, 17);
  assert.equal(new Set(config.NARCOTIC_CODES).size, 17);
  assert.ok(config.NARCOTIC_CODES.includes('51142226000001'));
  assert.ok(config.NARCOTIC_CODES.includes('51142206000029'));
});

test('the client store lookup exposes only configured, authorized store codes', async () => {
  const stores = await listStores({useruid: 'client-user', departmentuid: 'client-dept'}, async (url, options) => {
    assert.equal(url, 'https://arcusair.bdms.co.th/inventories/stores/byuser/');
    assert.equal(JSON.parse(options.body).useruid, 'client-user');
    assert.equal(JSON.parse(options.body).departmentuid, 'client-dept');
    return {ok: true, json: async () => ({stores: [{code: '48PH4', _id: STORE_UID}, {code: '48PHO', _id: 'c'.repeat(24)}, {code:'NON-PHARMACY', _id:'d'.repeat(24)}]})};
  });
  assert.deepEqual(stores.map(store => store.code), ['48PH4', '48PHO']);
});

test('same medicine and movement in two stores have different sign-off identities', async () => {
  const original = await normalizeLedger(response([movement(1)]), itemMasterUid);
  const store = {...config.STORES[1], uid: 'c'.repeat(24)};
  const rows = await fetchLedger({itemMasterUid, from: '2026-12-20', to: '2026-12-20', store}, {}, async (url, options) => {
    assert.equal(JSON.parse(options.body).storeuid, store.uid);
    return {ok: true, json: async () => response([movement(1)])};
  });
  assert.equal(rows[0].storeCode, '48PHO');
  assert.equal(rows[0].storeUid, store.uid);
  assert.notEqual(rows[0].id, original[0].id);
});
