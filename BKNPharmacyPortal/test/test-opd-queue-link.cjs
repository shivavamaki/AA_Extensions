'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const server = 'http://10.134.110.81:8765';
const caseId = 'OPDQ-20261215-003';
const number = 'O2612150003';
const workbenchUrl = 'https://arcusair.bdms.co.th/#!/pharmacy/dispenseworkbench/pharmacy/dispense';
const loginUrl = 'https://arcusair.bdms.co.th/#!/login';
const arcus = {url:workbenchUrl, frameId:0, tab:{id:1,url:workbenchUrl,windowId:7}};
const queue = {url:server + '/opd-queue-view', frameId:0, tab:{id:2,url:server + '/opd-queue-view'}};
const list = {type:'OPD_DISPENSING_LIST',server,from:'2026-12-15',to:'2026-12-15'};
const code = fs.readFileSync(path.join(__dirname, '../src/features/automate/opd-queue-link-background.js'), 'utf8');

function setup() {
  const counts = {read:0, native:0, write:0};
  const callerUrl = 'chrome-extension://synthetic/src/features/automate/queue-caller-frame.html';
  const callerCounts = {created:0, focused:0};
  const popups = [];
  const item = {id:caseId, arcusOrderNumber:number, status:'queued', hn:'TEST', patientuid:'a'.repeat(24),
    patientvisituid:'b'.repeat(24), meds:[{code:'SYNTHETIC', store:'OPD', quantity:'10'}]};
  let listener;
  const identity = {hn:'TEST', patientuid:item.patientuid, patientvisituid:item.patientvisituid, pharmacist:'Synthetic Pharmacist'};
  let failWrite = false;
  vm.runInNewContext(code, {URL, URLSearchParams, AbortSignal, chrome:{
    runtime:{getURL:file=>`chrome-extension://synthetic/${file}`,onMessage:{addListener(fn) { listener = fn; }}},
    windows:{getAll:async()=>popups, get:async()=>({left:40,top:30}),
      create:async options=>{
        assert.equal(options.url, callerUrl);
        assert.equal(options.type, 'popup');
        assert.equal(options.width, 380);
        callerCounts.created++;
        popups.push({id:12,tabs:[{url:options.url}]});
      },
      update:async (id, options)=>{
        assert.equal(id,12);
        assert.equal(options.focused,true);
        callerCounts.focused++;
      }},
    tabs:{sendMessage:async () => { counts.native++; throw Error('Manual tracking must not invoke dispensing'); }},
  }, fetch:async (url, options) => {
    if (options.method === 'PUT') {
      assert.equal(url, `${server}/api/opd-queue/${caseId}`);
      assert.deepEqual(JSON.parse(options.body), {action:'complete',user:'Synthetic Pharmacist'});
      counts.write++;
      if (failWrite) return {ok:false,status:503};
      item.status = 'completed';
      return {ok:true,json:async () => ({ok:true,case:item})};
    }
    const dayUrl = `${server}/api/opd-queue?from=2026-12-15&to=2026-12-15`;
    assert.ok(url === dayUrl || url === `${dayUrl}&view=summary`);
    counts.read++;
    return {ok:true,json:async () => ({ok:true,queue:[item]})};
  }}, {filename:'opd-queue-link-background.js'});
  const send = (message, sender) => new Promise(resolve => listener(message,sender,resolve));
  return {counts, item, send, callerCounts, popups,
    complete:(sender=arcus, revision='', verifiedIdentity=identity) => send({type:'OPD_DISPENSING_COMPLETE',server,caseId,orderNumber:number,revision,identity:verifiedIdentity}, sender),
    identity,
    setFailWrite:(value) => { failWrite = value; },
  };
}

test('Queue Caller opens one top-level extension popup and reuses it', async () => {
  const h = setup();
  const message = {type:'OPD_QUEUE_CALLER_OPEN'};
  assert.match((await h.send(message,queue)).error,/ArcusAir/);
  const results = await Promise.all([h.send(message,arcus),h.send(message,arcus)]);
  assert.ok(results.every(r=>r.ok));
  assert.equal(h.callerCounts.created,1);
  assert.equal((await h.send(message,arcus)).ok,true);
  assert.equal(h.callerCounts.focused,1);
  h.popups.length = 0;
  assert.equal((await h.send(message,arcus)).ok,true);
  assert.equal(h.callerCounts.created,2);
  assert.equal(h.counts.read,0);
});

test('Dispensing mode reads the queue only from an ArcusAir workbench tab', async () => {
  const h = setup();
  assert.match((await h.complete(queue)).error, /ArcusAir/);
  assert.match((await h.complete({...arcus,frameId:1})).error, /ArcusAir/);
  assert.match((await h.send(list,{...arcus,url:queue.url})).error, /ArcusAir/);
  assert.match((await h.send({...list,server:'http://localhost:8765'},arcus)).error, /pharmacy server/);
  assert.equal(h.counts.read, 0);
  const result = await h.send(list,arcus);
  assert.equal(result.queue[0].id, caseId);
  assert.equal(result.queue[0].arcusOrderNumber, number);
  assert.equal(result.queue[0].meds, undefined);
  assert.equal(result.queue[0].patientvisituid, undefined);
  assert.equal(h.counts.native, 0);
});

test('the current tab route controls access after ArcusAir hash navigation', async () => {
  const h = setup();
  const enteredWorkbench = {...arcus,url:loginUrl};
  assert.equal((await h.send(list,enteredWorkbench)).queue[0].id, caseId);
  assert.equal((await h.complete(enteredWorkbench)).case.status, 'completed');

  const leftWorkbench = {...arcus,tab:{...arcus.tab,url:loginUrl}};
  assert.match((await h.send(list,leftWorkbench)).error, /ArcusAir/);
  assert.match((await h.complete(leftWorkbench)).error, /ArcusAir/);
  assert.deepEqual(h.counts, {read:2,native:0,write:1});
});

test('manual completion validates the mapped order and the current revision', async () => {
  const h = setup();
  h.item.arcusOrderNumber = 'O2612150004';
  assert.match((await h.complete()).error, /changed or is unmapped/);
  assert.equal(h.counts.native, 0);
  h.item.arcusOrderNumber = number;
  h.item.resentAt = '2026-12-15T08:30:00+07:00';
  assert.match((await h.complete()).error, /changed or is unmapped/);
  assert.equal((await h.complete(arcus,h.item.resentAt)).case.status, 'completed');
  assert.equal((await h.complete(arcus,h.item.resentAt)).case.status, 'completed');
  assert.deepEqual(h.counts, {read:4,native:0,write:1});
});

test('queue completion rejects an unrelated or missing verified patient identity', async () => {
  const h = setup();
  assert.match((await h.complete(arcus,'',null)).error, /identifiers differ/);
  assert.match((await h.complete(arcus,'',{...h.identity,patientvisituid:'c'.repeat(24)})).error, /identifiers differ/);
  assert.equal(h.item.status, 'queued');
  assert.equal(h.counts.native, 0);
  assert.equal(h.counts.write, 0);
});

test('a queue save failure after confirmed dispensing retries the queue save only', async () => {
  const h = setup();
  h.setFailWrite(true);
  assert.match((await h.complete()).error, /ArcusAir shows Dispensed/);
  h.setFailWrite(false);
  assert.equal((await h.complete()).case.status, 'completed');
  assert.equal(h.counts.native, 0);
  assert.equal(h.counts.write, 2);
});
