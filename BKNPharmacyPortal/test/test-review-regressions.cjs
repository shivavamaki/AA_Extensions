'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../src');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const patient = id => ({patientContext: {patientuid: id}, customEvents: [], customMedications: [], adrEvents: []});

function timeline({deferSession = false, fail = false, serverUrl} = {}) {
  const nodes = new Map(), messages = [], timers = new Map(), writes = [];
  let ready, sessionCallback, timerId = 0;
  const env = {
    console,
    document: {
      getElementById: id => nodes.get(id) || null,
      createElement: () => ({setAttribute() {}, hidden: false, textContent: ''}),
      body: {prepend: node => nodes.set(node.id, node)},
      addEventListener: (name, callback) => { if (name === 'DOMContentLoaded') ready = callback; },
    },
    chrome: {
      storage: {
        local: {get: (keys, callback) => callback(serverUrl ? {'bknks.serverUrl': serverUrl} : {})},
        session: {get: (key, callback) => {
          sessionCallback = callback;
          if (!deferSession) callback({[key]: {journey: patient('A')}});
        }},
      },
      runtime: {
        lastError: null,
        onMessage: {addListener: callback => messages.push(callback)},
        sendMessage: (message, callback) => {
          writes.push(plain(message));
          callback(fail ? {ok: false, status: 503} : {ok: true, status: 200, json: {ok: true}});
        },
      },
    },
    setTimeout: fn => { timers.set(++timerId, fn); return timerId; },
    clearTimeout: id => timers.delete(id),
    location: {protocol: 'chrome-extension:'},
  };
  env.window = env;
  vm.createContext(env);
  vm.runInContext(read('shared/shared-data-client.js'), env);
  vm.runInContext(read('features/adrtimeline/page-adrtimeline.js'), env);
  return {
    env, nodes, writes, messages,
    run: code => vm.runInContext(code, env),
    ready: () => ready(),
    session: journey => sessionCallback({payload_medicationJourney: {journey}}),
    receive: journey => messages.forEach(fn => fn({type: 'OPEN_MEDICATION_JOURNEY', journey})),
    flush: () => vm.runInContext('_flushAdrTimelineSave()', env),
  };
}

async function preload(saved) {
  const source = read('features/adrtimeline/content-adrtimeline.js');
  const block = source.slice(source.indexOf('      /* Step 7.7:'), source.indexOf('      /* Step 7.8:'));
  const journey = patient('A');
  // Real builder starts with the legacy model; the preload must prefer the saved array.
  delete journey.adrEvents;
  await vm.runInNewContext('(async () => {' + block + '})()', {
    context: journey.patientContext, journey,
    window: {BKNData: {loadAdrTimeline: async () => saved}},
  });
  return journey;
}

test('ADR events survive server preload, render and a later edit/save', async () => {
  const events = [{id: 'event', start: '2026-10-19', end: '', symptoms: 'Synthetic symptom'}];
  const journey = await preload({adrEvents: events, adrEvent: {date: '2000-01-01'}});
  const t = timeline();
  t.env.incoming = journey;
  t.run('renderMedicationJourney(incoming, false)');
  assert.equal(t.writes.length, 0, 'opening data must not write it back');
  t.run('_journeyData.customEvents.push({id:"manual",note:"Synthetic edit"}); _persistAdrTimeline()');
  await t.flush();
  assert.deepEqual(JSON.parse(t.writes[0].body).adrEvents, events);
});

test('legacy ADR event is still migrated on editing', async () => {
  const t = timeline();
  t.env.incoming = await preload({adrEvent: {date: '2026-10-18', symptoms: 'Legacy synthetic'}});
  t.run('renderMedicationJourney(incoming, false); _persistAdrTimeline()');
  await t.flush();
  const events = JSON.parse(t.writes[0].body).adrEvents;
  assert.equal(events.length, 1);
  assert.equal(events[0].start, '2026-10-18');
});

test('reused ADR tab receives later patients without overwriting their data on open', async () => {
  const t = timeline();
  await t.ready();
  assert.equal(t.messages.length, 1);
  assert.equal(t.run('_journeyData.patientContext.patientuid'), 'A');
  t.receive(patient('B'));
  assert.equal(t.run('_journeyData.patientContext.patientuid'), 'B');
  assert.equal(t.writes.length, 0);
});

test('late initial storage response cannot replace a newer live patient', async () => {
  const t = timeline({deferSession: true});
  const pending = t.ready();
  t.receive(patient('B'));
  t.session(patient('A'));
  await pending;
  assert.equal(t.run('_journeyData.patientContext.patientuid'), 'B');
});

test('switching patients flushes the old snapshot under its original identity', async () => {
  const t = timeline();
  await t.ready();
  t.run('_journeyData.adrEvents.push({id:"A-event",start:"2026-10-19"}); _persistAdrTimeline()');
  t.receive(patient('B'));
  t.run('_journeyData.adrEvents.push({id:"B-event",start:"2026-10-19"}); _persistAdrTimeline()');
  await t.flush();
  assert.equal(t.writes.length, 2);
  assert(t.writes[0].url.endsWith('/A/adr-timeline'));
  assert.equal(JSON.parse(t.writes[0].body).adrEvents[0].id, 'A-event');
  assert(t.writes[1].url.endsWith('/B/adr-timeline'));
  assert.equal(JSON.parse(t.writes[1].body).adrEvents[0].id, 'B-event');
});

test('ADR saves use the shared default server without explicit configuration', async () => {
  const t = timeline();
  await t.ready();
  t.run('_persistAdrTimeline()');
  await t.flush();
  assert.equal(t.writes[0].url, 'http://10.134.110.81:8765/api/patients/A/adr-timeline');
});

test('ADR saves honor configured server and surface refused writes', async () => {
  const t = timeline({fail: true, serverUrl: 'http://synthetic.local:8765'});
  await t.ready();
  t.run('_persistAdrTimeline()');
  await t.flush();
  assert(t.writes[0].url.startsWith('http://synthetic.local:8765/'));
  const status = t.nodes.get('mj-save-status');
  assert.equal(status.hidden, false);
  assert.match(status.textContent, /were not saved/);
  t.env.BKNData.saveAdrTimeline = async () => true;
  t.run('_persistAdrTimeline()');
  await t.flush();
  assert.equal(status.hidden, true);
});

test('ADR saves complete in edit order, even when the first request is delayed', async () => {
  const t = timeline();
  await t.ready();
  let finishFirst;
  const calls = [];
  t.env.BKNData.saveAdrTimeline = async (id, payload) => {
    calls.push(plain(payload));
    if (calls.length === 1) return new Promise(resolve => { finishFirst = resolve; });
    return true;
  };
  t.run('_persistAdrTimeline()');
  const first = t.flush();
  await Promise.resolve();
  t.run('_journeyData.customEvents.push({note:"Second edit"}); _persistAdrTimeline()');
  const second = t.flush();
  await Promise.resolve();
  assert.equal(calls.length, 1);
  finishFirst(true);
  await Promise.all([first, second]);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].customEvents.length, 0);
  assert.equal(calls[1].customEvents[0].note, 'Second edit');
});

test('ADR extension page loads the shared data client before its page script', () => {
  const html = read('features/adrtimeline/page-adrtimeline.html');
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(match => match[1]);
  assert(scripts.includes('../../shared/shared-data-client.js'));
  assert(scripts.indexOf('../../shared/shared-data-client.js') < scripts.indexOf('page-adrtimeline.js'));
});

function emar(queuedDrug, currentDrug, extra = {}) {
  const source = read('features/iv-worklist/content-iv-worklist.js');
  const writes = [], alerts = [], notices = [];
  const row = {id: 'synthetic', hn: 'TEST', visitNo: 'I-TEST', room: '401', ward: 'Ward 4',
    slot: '14:00', status: 'pending', drug: queuedDrug, ...extra};
  const env = {
    console, window: {},
    readPatient: () => ({hn: 'TEST', visitNo: 'I-TEST', room: '401', ward: 'Ward 4'}),
    readOrder: () => ({drug: 'Synthetic IV', ...currentDrug}), readTiming: () => '14:00',
    todayStr: () => '2026-10-19',
    api: async () => ({ok: true, json: [row]}),
    addCase: async payload => { writes.push(plain(payload)); return {ok: true}; },
    alert: text => alerts.push(text), toast: (message, kind) => notices.push({message, kind}),
  };
  vm.createContext(env);
  vm.runInContext(
    source.slice(source.indexOf('  async function findExisting('), source.indexOf('  async function addCase(')) +
    source.slice(source.indexOf('  async function onClick('), source.indexOf('  function inject(')), env);
  return {writes, alerts, notices, row, click: () => env.onClick({}, {})};
}
const drug = {name: 'Synthetic IV', dose: '1 g', freq: 'Every 12 hours', route: 'IV'};

test('pending 1 g dose is flagged for review when eMAR changes to 2 g', async () => {
  const e = emar(drug, {...drug, dose: '2 g'}, {preparedAt: null});
  await e.click();
  assert.equal(e.writes.length, 0);
  assert.match(e.alerts[0], /queued 1 g → eMAR 2 g/);
  assert.equal(e.row.drug.dose, '1 g');
  assert.doesNotMatch(e.notices[0].message, /Already queued/);
});

for (const [field, value] of [['dose', '2 g'], ['freq', 'Every 8 hours'], ['route', 'IV infusion']]) {
  test('eMAR ' + field + ' change requires review and preserves the existing preparation', async () => {
    const e = emar(drug, {...drug, [field]: value}, {preparedAt: '2026-10-19T10:00:00+07:00', preparedBy: 'Synthetic preparer'});
    const original = plain(e.row);
    await e.click();
    assert.equal(e.writes.length, 0);
    assert.equal(e.alerts.length, 1);
    assert(e.alerts[0].includes(value));
    assert.equal(e.notices.at(-1).kind, 'err');
    assert.deepEqual(e.row, original);
  });
}

test('unchanged eMAR order remains deduplicated with normalized whitespace and case', async () => {
  const e = emar(drug, {...drug, dose: ' 1   G ', route: ' iv '});
  await e.click();
  assert.equal(e.alerts.length, 0);
  assert.equal(e.writes.length, 0);
  assert.match(e.notices[0].message, /Already queued/);
});
