'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../src/features/home-med/page-home-med.js'), 'utf8');
const databaseCode = source.slice(source.indexOf('async function _loadMedicationDatabase('), source.indexOf('/* Pharmacist-curated phrase overrides'));
const nameCode = source.slice(source.indexOf('let _medNameIndex = null;'), source.indexOf('function _uniquePhysicians('));
const addCode = source.slice(source.indexOf('function _addMeds('), source.indexOf('function _bindRowEditing('));
const reconcileCode = source.slice(source.indexOf('function _updateReconAddButton('), source.indexOf('async function _refreshReconContextFromArcus('));
const db = {
  '11001': {name:'Non Hospital Formulary Item', code:'11001', has_image:true},
  '1001': {name:'Synthetic 0.025% Nasal Drops (10Ml)', code:'1001', has_image:true},
  '1002': {name:'Synthetic 0.05% Nasal Spray (10Ml)', code:'1002', has_image:true},
  '1003': {name:'Synthetic 0.25% Nasal Drops (10Ml)', code:'1003', has_image:true},
  '1004': {name:'Synthetic 5 mg Tablet', code:'1004', has_image:true},
  '2001': {name:'Example (1 Mg/2Ml) Respule', code:'2001', has_image:false},
  '3001': {name:'Other 100mg Tablet', code:'3001', has_image:true},
  '3002': {name:'Other 100 mg Tab', code:'3002', has_image:true},
};
const controls = new Map();
const document = {getElementById(id) {
  if (!controls.has(id)) controls.set(id, {addEventListener(name, fn) { this[name] = fn; }});
  return controls.get(id);
}};
let fetches = 0, persisted = 0, rendered = 0, panelUpdates = 0, finishDatabase;
const sandbox = {
  document, norm: value => String(value || '').trim().replace(/\s+/g, ' '),
  _medDbByCode:null, _medDbLoadPromise:null, _context:{patientuid:'synthetic'},
  _meds:[], _reconSelected:new Set(), _reconAdding:false, _reconMeds:[],
  _persist() { persisted++; }, renderMeds() { rendered++; },
  renderReconPanel() { panelUpdates++; },
  _reconInstruction: m => ({instruction:m.instruction, frequencyTh:m.frequencyTh}),
  BKNData:{serverFetch() {
    fetches++;
    if (fetches === 1) return Promise.resolve({ok:false});
    return new Promise(resolve => finishDatabase = () => resolve({ok:true,json:db}));
  }},
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(databaseCode + nameCode + addCode + reconcileCode, sandbox);
vm.runInContext('_medImagesBase = "http://test"', sandbox);
sandbox._bindReconPanel();
const photos = med => Array.from(sandbox._medicineImageCandidates(med));
const url = code => `http://test/med-image/${code}?size=512`;

(async () => {
  await sandbox._loadMedicationDatabase();
  assert.equal(sandbox._medDbByCode, null, 'transient failure must allow a later database fetch');
  assert.equal(sandbox._buildNameIndex().length, 0);
  sandbox._reconMeds = [
    {_id:1, drug:'Synthetic (0.025%) Nasal DROP (10 mL).', code:'011001', addable:true, instruction:'synthetic instruction', frequencyTh:'synthetic frequency'},
    {_id:2, drug:'Example-*** 1Mg / 2 mL *** Respule', code:'11001', addable:true, instruction:'synthetic instruction'},
    {_id:3, drug:'Other 100 mg Tablet', code:'011001', addable:false},
  ];
  for (const m of sandbox._reconMeds) sandbox._reconSelected.add(m._id);
  const addButton = controls.get('reconAddBtn');
  const pending = addButton.click();
  assert.equal(addButton.disabled, true);
  await addButton.click(); // a second click while the master is loading
  finishDatabase();
  await pending;
  assert.equal(fetches, 2);
  assert.equal(rendered, 1, 'selected reconciliation medicines render in a single batch');
  assert.equal(persisted, 1);
  assert.equal(panelUpdates, 1);
  assert.equal(sandbox._meds.length, 2);
  const [first, second] = sandbox._meds;
  assert.equal(first.code, '011001', 'source medication code remains intact');
  assert.equal(first.source, 'pom');
  assert.equal(first.instruction, 'synthetic instruction');
  assert.equal(first.frequencyTh, 'synthetic frequency');
  assert.deepEqual(photos(first), [url('1001'),url('11001')]);
  // The master flag can be stale; the image server checks actual file availability.
  assert.deepEqual(photos(second), [url('2001'),url('11001')]);
  assert.deepEqual(photos({drug:first.drug,code:'external-id',source:'pom'}), [url('1001')]);
  assert.deepEqual(photos({drug:db['1002'].name,code:'1002',source:'pom'}), [url('1002')]);
  assert.deepEqual(photos({drug:first.drug,code:'1002',source:'pom'}), [], 'conflicting formulary code and name must not attach the wrong photo');
  assert.deepEqual(photos({drug:first.drug,code:'',source:'pom'}), [url('1001')]);
  assert.deepEqual(photos({drug:'Synthetic 0.5% Nasal Drops (10 mL)',code:'011001',source:'pom'}), [url('11001')]);
  assert.deepEqual(photos({drug:'Synthetic 0.025% Nasal Spray (10 mL)',code:'011001',source:'pom'}), [url('11001')]);
  assert.deepEqual(photos({drug:'Synthetic 0.025% Nasal Drops (15 mL)',code:'011001',source:'pom'}), [url('11001')]);
  assert.deepEqual(photos({drug:'Synthetic .5 mg Tablet',code:'011001',source:'pom'}), [url('11001')], 'leading decimal must not match a tenfold higher strength');
  assert.deepEqual(photos({drug:'Synthetic .0250% Nasal Drop (10 mL)',code:'011001',source:'pom'}), [url('1001'),url('11001')]);
  assert.deepEqual(photos({drug:'Other 100 mg Tablet',code:'011001',source:'pom'}), [url('11001')], 'ambiguous local product must not get an arbitrary photo');
  assert.deepEqual(photos({drug:'Unknown medicine',code:'11001',source:'pom'}), [url('11001')]);
  assert.deepEqual(photos({drug:'Non Hospital Formulary Item',code:'011001'}), [url('11001')]);
  assert.deepEqual(photos({drug:'Non Hospital Formulary',code:''}), [url('11001')]);
  assert.deepEqual(photos(JSON.parse(JSON.stringify(first))), [url('1001'),url('11001')], 'saved POM rows use the same resolution');
  console.log('PASS: POM add batch, master retry, generic and external photo codes, saved rows, exact strength/form/pack matching and ambiguity guard');
})().catch(err => { console.error(err); process.exitCode = 1; });
