'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../src/features/home-med/page-home-med.js'), 'utf8');
const photoCode = source.slice(source.indexOf('function _buildMedicinePhotoSlot('), source.indexOf('function _cleanValue('));
const toolbarCode = source.slice(source.indexOf('function bindToolbar()'), source.indexOf('function updatePageCounterTotal()'));
const controls = Object.fromEntries(['btnPrint', 'btnPdf', 'hmPhotoStatus', 'hmPhotoRetry'].map(id => [id, {}]));
const requests = [];
const slots = [];
const tick = () => new Promise(resolve => setImmediate(resolve));

class Photo {
  constructor() {
    this.events = new Map();
    this.dataset = {};
    this.complete = false;
    this.naturalWidth = 0;
  }
  addEventListener(name, handler) { this.events.set(name, handler); }
  removeEventListener(name, handler) { if (this.events.get(name) === handler) this.events.delete(name); }
  set src(url) {
    this.url = url;
    this.complete = false;
    this.naturalWidth = 0;
    requests.push({url, image: this});
  }
  get src() { return this.url; }
  removeAttribute() { this.url = ''; this.naturalWidth = 0; }
  decode() { return this.decodeGate || Promise.resolve(); }
  load(decodeGate) {
    this.complete = true;
    this.naturalWidth = 512;
    this.decodeGate = decodeGate;
    this.events.get('load')?.();
  }
  fail() { this.events.get('error')?.(); }
}

function slot(code) {
  return {
    dataset: { photoState: code ? 'pending' : 'unavailable', fallbackIcon: '💊',
      ...(code ? { imgCandidates: encodeURIComponent(JSON.stringify([`http://test/med-image/${code}?size=512`])) } : {}) },
    classList: {add(){}, remove(){}}, isConnected: true,
    replaceChildren(img) { this.image = img; },
  };
}

function select(selector) {
  return slots.filter(slot => slot.isConnected &&
    (!selector.includes('="pending"') || slot.dataset.photoState === 'pending') &&
    (!selector.includes('="unavailable"') || slot.dataset.photoState === 'unavailable') &&
    (!selector.includes('[data-img-candidates]') || slot.dataset.imgCandidates));
}

let printed = 0, confirmMissing = false;
const messages = [];
const table = {querySelectorAll:select};
const sandbox = {
  URL, Date, Promise, WeakMap, AbortController, setTimeout:(fn, ms) => setTimeout(fn, ms === 10000 ? 100 : ms), clearTimeout,
  document: {querySelectorAll:select, getElementById:id => id === 'medTable' ? table : controls[id], createElement:() => new Photo()},
  _renderNoImageSlot:icon => `<span>${icon}</span>`,
  _NO_PICTURE_CODE:'11001',
  _confirmEndDatesBeforePrint:() => true, _context:{patientuid:'synthetic'},
  buildFileName:() => 'synthetic', applyPrintSettings(){}, currentPrintSettingsFromControls(){},
  confirm(message) { messages.push(message); return confirmMissing; },
  print() { printed++; },
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(photoCode + toolbarCode, sandbox);
sandbox.bindToolbar();

(async () => {
  slots.push(slot('A'), slot('B'), slot(null));
  vm.runInContext('_sheetDataReady = true', sandbox);
  const ready = sandbox._bindMedicineImageFallbacks(table);
  await tick();
  assert.equal(requests.length, 2);
  assert.equal(controls.btnPrint.disabled, true);
  controls.btnPrint.onclick();
  assert.equal(printed, 0, 'pending image must prevent printing');
  let finishDecode;
  const decodeGate = new Promise(resolve => finishDecode = resolve);
  requests[0].image.load(decodeGate);
  requests[1].image.fail();
  await tick();
  assert.equal(requests.length, 3);
  assert(new URL(requests[2].url).searchParams.has('photoRetry'));
  requests[2].image.fail();
  await tick();
  assert.equal(controls.btnPrint.disabled, true, 'network load does not count until decoding finishes');
  assert.match(controls.hmPhotoStatus.textContent, /loading 1/);
  finishDecode();
  await ready;
  assert.equal(controls.btnPrint.disabled, false);
  assert.equal(controls.btnPdf.disabled, false);
  assert.match(controls.hmPhotoStatus.textContent, /Photos 1\/3 · unavailable 2/);
  assert.equal(controls.hmPhotoRetry.hidden, false);
  controls.btnPrint.onclick();
  assert.equal(printed, 0, 'unavailable photos need explicit confirmation');
  assert.match(messages[0], /2 medicine photo/);
  confirmMissing = true;
  controls.btnPdf.onclick();
  assert.equal(printed, 1);

  const retry = sandbox._retryUnavailablePhotos();
  await tick();
  assert.equal(controls.btnPrint.disabled, true);
  assert.equal(requests.length, 4, 'retry requests only the failed image with a code');
  requests[3].image.load();
  await retry;
  assert.match(controls.hmPhotoStatus.textContent, /Photos 2\/3 · unavailable 1/);
  assert.equal(controls.hmPhotoRetry.hidden, true);
  assert.equal(controls.btnPrint.disabled, false);

  for (let i = 0; i < 8; i++) slots.push(slot(`extra-${i}`));
  const extra = sandbox._bindMedicineImageFallbacks(table);
  await tick();
  assert.equal(requests.length, 10, 'at most six image requests start at once');
  for (const request of requests.slice(4, 10)) request.image.load();
  await tick();
  assert.equal(requests.length, 12);
  for (const request of requests.slice(10)) request.image.load();
  await extra;
  assert.match(controls.hmPhotoStatus.textContent, /Photos 10\/11/);
  assert.equal(controls.btnPrint.disabled, false);

  slots.push(slot('timeout'));
  const stalled = sandbox._bindMedicineImageFallbacks(table);
  await tick();
  const firstAttempt = requests.at(-1);
  await new Promise(resolve => setTimeout(resolve, 125));
  const timedRetry = requests.at(-1);
  assert.notEqual(firstAttempt, timedRetry, 'a stalled request must time out and retry');
  assert.notEqual(firstAttempt.image, timedRetry.image, 'late events must stay on the old element');
  timedRetry.image.load();
  await stalled;
  assert.equal(controls.btnPrint.disabled, false);

  const removed = slot('removed');
  slots.push(removed);
  const oldRender = sandbox._bindMedicineImageFallbacks(table);
  await tick();
  removed.isConnected = false;
  await sandbox._bindMedicineImageFallbacks(table);
  await oldRender;
  assert.equal(controls.btnPrint.disabled, false, 'removed rows must not keep the current sheet waiting');

  const missingProduct = slot('unavailable-product');
  missingProduct.dataset.imgCandidates = encodeURIComponent(JSON.stringify([
    'http://test/med-image/unavailable-product?size=512', 'http://test/med-image/11001?size=512',
  ]));
  const generic = slot('11001');
  slots.push(missingProduct, generic);
  const priorRequests = requests.length;
  const fallbackReady = sandbox._bindMedicineImageFallbacks(table);
  await tick();
  requests[priorRequests].image.fail();
  requests[priorRequests + 1].image.load();
  await tick();
  requests[priorRequests + 2].image.fail();
  await tick();
  assert.match(requests[priorRequests + 3].url, /med-image\/11001/);
  requests[priorRequests + 3].image.load();
  await fallbackReady;
  assert.equal(missingProduct.dataset.photoState, 'placeholder');
  assert.equal(generic.dataset.photoState, 'placeholder');
  assert.equal(controls.hmPhotoRetry.textContent, 'Retry photos (1)', 'only the missing specific product can be retried');
  assert.match(controls.hmPhotoStatus.textContent, /unavailable 3/);
  assert.equal(controls.btnPrint.disabled, false);
  console.log('PASS: decoded-photo readiness, retries, timeout, removal, missing-photo confirmation, manual recovery and bounded parallel loading');
})().catch(error => { console.error(error); process.exitCode = 1; });
