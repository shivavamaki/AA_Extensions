'use strict';

// Rebuild the report-derived store-bin seed from archived Jasper XLS exports.
// Live ArcusAir lookups are stored separately by the pharmacy server.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = __dirname;
const reportsDir = path.join(root, 'data', 'temp-reports');
const target = path.join(root, 'data', 'inventory-control', 'store-bins-reports.json');
const parserContext = {window: {}, TextDecoder, Uint8Array, DataView, ArrayBuffer};
vm.runInNewContext(fs.readFileSync(path.join(root, '../BKNPharmacyPortal/src/shared/ipd-roster.js'), 'utf8'), parserContext);
const parseXls = parserContext.window.BKNIPDRoster.parseXlsBuffer;
require('../BKNPharmacyPortal/src/features/inventory-control/inventory-config.js');
const config = globalThis.BKNInventoryConfig;
const medicineDb = JSON.parse(fs.readFileSync(path.join(root, 'data/rx/medication-db.json'), 'utf8').replace(/^\uFEFF/, ''));
const medicineCodes = new Set([...Object.keys(medicineDb), ...config.NARCOTIC_CODES, ...config.PSYCHOTROPIC_CODES]);
const storeNames = new Map([
  ['inpatient pharmacy', '48PH4'], ['inpatient pharmacy (floor g)', '48PH4'], ['48ph4', '48PH4'],
  ['outpatient pharmacy', '48PHO'], ['outpatient pharmacy (floor 1)', '48PHO'], ['48pho', '48PHO'],
  ['pharmacy floor 2', '48PHF'], ['pharmacy (floor 2)', '48PHF'], ['48phf', '48PHF'],
]);

function clean(value) { return String(value ?? '').trim().replace(/\s+/g, ' '); }
function storeCode(value) { return storeNames.get(clean(value).toLowerCase()); }

function reportBins(sheets, type) {
  const result = new Map();
  for (const sheet of sheets) {
    const rows = sheet.rows;
    const headerIndex = rows.findIndex(row => row.some(value => clean(value).toLowerCase() === 'code') &&
      row.some(value => ['bin', 'storebin', 'store bin'].includes(clean(value).toLowerCase())));
    if (headerIndex < 0) continue;
    const headings = rows[headerIndex].map(value => clean(value).toLowerCase());
    const codeIndex = headings.indexOf('code');
    const binIndex = headings.findIndex(value => ['bin', 'storebin', 'store bin'].includes(value));
    const storeIndex = headings.indexOf('store');
    let store = null;
    if (type === '174') {
      for (const row of rows.slice(0, 20)) {
        const match = row.map(clean).join(' ').match(/Store\s*Name\s*:\s*(.+)$/i);
        if (match) store = storeCode(match[1]);
      }
    }
    for (const row of rows.slice(headerIndex + 1)) {
      if (type === '917' && storeIndex >= 0 && clean(row[storeIndex])) store = storeCode(row[storeIndex]);
      const code = clean(row[codeIndex]);
      const bin = clean(row[binIndex]);
      if (!store || !medicineCodes.has(code) || !bin || ['-', '0', 'No StoreBin'].includes(bin) || bin.length > 100) continue;
      const key = `${store}|${code}`;
      if (!result.has(key)) result.set(key, new Set());
      result.get(key).add(bin);
    }
  }
  return result;
}

const files = fs.readdirSync(reportsDir).flatMap(name => {
  const match = name.match(/^RT_COMMON_(174|917)_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})\.xls$/i);
  if (!match) return [];
  const [, type, year, month, day, hour, minute, second] = match;
  return [{name, type, observedAt: new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}+07:00`).toISOString()}];
}).sort((a, b) => b.observedAt.localeCompare(a.observedAt) || a.type.localeCompare(b.type));
const stores = Object.fromEntries(config.STORES.map(store => [store.code, {}]));
let failed = 0;
for (const [index, file] of files.entries()) {
  try {
    const bytes = fs.readFileSync(path.join(reportsDir, file.name));
    const sheets = parseXls(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    for (const [key, bins] of reportBins(sheets, file.type)) {
      const [store, code] = key.split('|');
      if (!Object.hasOwn(stores[store], code)) {
        stores[store][code] = {bins: [...bins].sort((a, b) => a.localeCompare(b, undefined, {numeric: true})),
          source: `RT_COMMON_${file.type}`, observedAt: file.observedAt};
      }
    }
  } catch (_) { failed++; }
  if ((index + 1) % 200 === 0) console.log(`Read ${index + 1}/${files.length} reports`);
}
if (!Object.values(stores).some(records => Object.keys(records).length)) throw Error('No medicine store bins were found in the reports.');
fs.mkdirSync(path.dirname(target), {recursive: true});
const temporary = target + '.' + process.pid + '.tmp';
fs.writeFileSync(temporary, JSON.stringify({stores, generatedAt: new Date().toISOString()}, null, 2));
fs.renameSync(temporary, target);
console.log(JSON.stringify({reportsRead: files.length - failed, unreadableReports: failed,
  medicinesByStore: Object.fromEntries(Object.entries(stores).map(([code, bins]) => [code, Object.keys(bins).length]))}));
