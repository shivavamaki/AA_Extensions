import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker, {handle, midnight, validatePackage} from '../src/worker.mjs';
const DEVICE_LIFETIME = 90 * 86400000;
const NOW = Date.parse('2026-10-20T08:00:00Z');
const secret = 'test-only-bridge-secret-with-at-least-32-characters';
const id = 'pkg_'+'a'.repeat(32), sid = 'sub_'+'b'.repeat(32);
function fixture() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../migrations/0001_mobile.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0002_registered_devices.sql', import.meta.url), 'utf8'));
  class Statement {
    constructor(sql, args=[]) { this.sql=sql; this.args=args; }
    bind(...args) { return new Statement(this.sql,args); }
    first() { return sqlite.prepare(this.sql).get(...this.args) || null; }
    all() { return {results:sqlite.prepare(this.sql).all(...this.args)}; }
    run() { return {meta:{changes:Number(sqlite.prepare(this.sql).run(...this.args).changes)}}; }
  }
  const env = {BRIDGE_SECRET:secret,bknmobile:{prepare:sql=>new Statement(sql),batch(statements) {
    sqlite.exec('BEGIN');
    try {const results=statements.map(s=>s.run()); sqlite.exec('COMMIT'); return results;}
    catch(e) {sqlite.exec('ROLLBACK'); throw e;}
  }}};
  async function call(path, data, {token, cookie, method=data===undefined?'GET':'POST',now=NOW,origin}={}) {
    const headers={}; if(token) headers.Authorization='Bearer '+token;
    if(cookie) headers.Cookie=cookie; if(origin) headers.Origin=origin;
    try {
      const response=await handle(new Request('https://phone.test'+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data)}),env,now);
      return {status:response.status,body:await response.json(),cookie:response.headers.get('Set-Cookie')?.split(';')[0],setCookie:response.headers.get('Set-Cookie')};
    } catch(e) {if(!e.status) throw e; return {status:e.status};}
  }
  async function pair(staffId='alice') {
    const started=await call('/mobile/pairings',{});
    assert.equal(started.status,201);
    assert.equal((await call('/bridge/pairings/approve',{code:started.body.code,staffId},{token:secret})).status,200);
    const result=await call('/mobile/pairings/status',{}, {token:started.body.pollToken});
    assert.equal(result.status,200); return result.cookie;
  }
  const payload=(overrides={})=>({schemaVersion:1,packageId:id,revision:1,orderNumber:'I12345',sourceCapturedAt:new Date(NOW).toISOString(),medicineRows:[{rowId:'1',code:'11001',sourceChecked:false},{rowId:'2',code:'11001',sourceChecked:true}],assignedStaffIds:['alice'],...overrides});
  const publish=async overrides=>call('/bridge/packages/'+id,payload(overrides),{token:secret,method:'PUT'});
  return {sqlite,env,call,pair,payload,publish};
}
test('Bangkok midnight and strict minimal package schema',()=>{
  assert.equal(new Date(midnight(NOW)).toISOString(),'2026-10-20T17:00:00.000Z');
  const f=fixture();
  assert.equal(validatePackage(f.payload(),NOW).medicineRows.length,2);
  for(const overrides of [{patientName:'private'},{sourceCapturedAt:'2026-10-19T00:00:00Z'},{assignedStaffIds:[]},{medicineRows:[{rowId:'1',code:'x',sourceChecked:false,patientName:'x'}]}])
    assert.throws(()=>validatePackage(f.payload(overrides),NOW));
});
test('authentication, pairing possession, origin, and rate limit',async()=>{
  const f=fixture();
  assert.equal((await f.call('/mobile/session')).status,401);
  assert.equal((await f.call('/bridge/submissions')).status,401);
  assert.equal((await f.call('/mobile/pairings/status',{}, {token:'A'.repeat(12)})).status,401);
  assert.equal((await f.call('/mobile/pairings',{}, {origin:'https://other.test'})).status,403);
  for(let n=0;n<10;n++) assert.equal((await f.call('/mobile/pairings',{})).status,201);
  assert.equal((await f.call('/mobile/pairings',{})).status,429);
});
test('only assigned orders visible, duplicate medicine codes preserved',async()=>{
  const f=fixture(), alice=await f.pair(), bob=await f.pair('bob'); await f.publish();
  assert.equal((await f.call('/mobile/order-lookup',{orderNumber:'I12345'},{cookie:bob})).status,404);
  const result=await f.call('/mobile/order-lookup',{orderNumber:'I12345'},{cookie:alice});
  assert.equal(result.body.package.medicineRows.length,2);
  assert.equal((await f.call('/mobile/order-lookup',{orderNumber:'I99999'},{cookie:alice})).status,404);
});
test('stale publish cannot change assignments; fresh revision replaces them',async()=>{
  const f=fixture(); await f.publish();
  assert.equal((await f.publish({assignedStaffIds:['bob']})).status,409);
  assert.equal(f.sqlite.prepare('SELECT staff_id FROM assignments').get().staff_id,'alice');
  assert.equal((await f.publish({revision:2,assignedStaffIds:['bob']})).status,200);
  assert.equal(f.sqlite.prepare('SELECT staff_id FROM assignments').get().staff_id,'bob');
  assert.equal((await f.publish({revision:3,orderNumber:'I999'})).status,409);
});
test('duplicate retry returns original receipt and concurrent acknowledgements cannot double count',async()=>{
  const f=fixture(),cookie=await f.pair(); await f.publish();
  const data={submissionId:sid,revision:1,action:'preparation_acknowledged'};
  const results=await Promise.all([f.call('/mobile/packages/'+id+'/submissions',data,{cookie}),f.call('/mobile/packages/'+id+'/submissions',{...data,submissionId:'sub_'+'c'.repeat(32)},{cookie})]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal((await f.call('/mobile/packages/'+id+'/submissions',data,{cookie})).status,200);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM submissions').get().n,1);
  assert.equal((await f.call('/mobile/packages/'+id+'/submissions',{...data,staffId:'bob'},{cookie})).status,400);
});
test('changed, revoked, and expired orders reject submissions',async()=>{
  const f=fixture(),cookie=await f.pair(); await f.publish(); await f.publish({revision:2});
  const data={submissionId:sid,revision:1,action:'preparation_acknowledged'};
  assert.equal((await f.call('/mobile/packages/'+id+'/submissions',data,{cookie})).status,409);
  assert.equal((await f.call('/mobile/order-lookup',{orderNumber:'I12345'},{cookie,now:midnight(NOW)})).status,404);
  await f.call('/bridge/packages/'+id+'/revoke',{}, {token:secret});
  assert.equal((await f.call('/mobile/packages/'+id+'/submissions',{...data,revision:2},{cookie})).status,404);
});
test('cleanup expires package content while retaining unimported submissions',async()=>{
  const f=fixture(),cookie=await f.pair(); await f.publish();
  await f.call('/mobile/packages/'+id+'/submissions',{submissionId:sid,revision:1,action:'preparation_acknowledged'},{cookie});
  await worker.scheduled({scheduledTime:midnight(NOW)},f.env);
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM packages').get().n,0);
  assert.equal((await f.call('/mobile/session',undefined,{cookie,now:midnight(NOW)})).status,200);
  const feed=await f.call('/bridge/submissions',undefined,{token:secret});
  assert.equal(feed.body.rows.length,1); assert.equal(feed.body.rows[0].disposition,'pending_internal_review');
  await f.call('/bridge/submissions/'+sid+'/receipt',{}, {token:secret});
  assert.equal((await f.call('/bridge/submissions',undefined,{token:secret})).body.rows[0].disposition,'received_for_internal_review');
});
test('registration lasts 90 days, renews on return, and expired registrations cannot revive',async()=>{
  const f=fixture(),cookie=await f.pair();
  const initial=await f.call('/mobile/session',undefined,{cookie});
  assert.equal(initial.body.expiresAt,NOW+DEVICE_LIFETIME);
  assert.match(initial.setCookie,/Secure; HttpOnly; SameSite=Strict; Max-Age=7776000/);
  const next=await f.call('/mobile/session',undefined,{cookie,now:NOW+2*86400000});
  assert.equal(next.status,200); assert.equal(next.body.expiresAt,NOW+2*86400000+DEVICE_LIFETIME);
  assert.equal((await f.call('/mobile/session',undefined,{cookie,now:next.body.expiresAt})).status,401);
});
test('registration uses a separate cookie secret and consumes approval once',async()=>{
  const f=fixture(),started=await f.call('/mobile/pairings',{});
  await f.call('/bridge/pairings/approve',{code:started.body.code,staffId:'alice'},{token:secret});
  const registered=await f.call('/mobile/pairings/status',{}, {token:started.body.pollToken});
  assert.equal(registered.status,200);
  assert.ok(!registered.cookie.includes(started.body.pollToken));
  assert.equal((await f.call('/mobile/pairings/status',{}, {token:started.body.pollToken})).status,410);
  assert.equal((await f.call('/mobile/session',undefined,{cookie:'__Host-bkn_mobile='+started.body.pollToken})).status,401);
});
test('single device revocation leaves other phone active and rejects renewal',async()=>{
  const f=fixture(),first=await f.pair(),second=await f.pair();
  const device=(await f.call('/mobile/session',undefined,{cookie:first})).body.deviceId;
  const listing=await f.call('/bridge/devices',undefined,{token:secret});
  assert.equal(listing.body.devices.length,2);
  assert.ok(!JSON.stringify(listing.body).includes('token_hash'));
  assert.equal((await f.call('/bridge/devices')).status,401);
  await f.call('/bridge/devices/'+device+'/revoke',{}, {token:secret});
  assert.equal((await f.call('/mobile/session',undefined,{cookie:first,now:NOW+86400000})).status,401);
  assert.equal((await f.call('/mobile/session',undefined,{cookie:second})).status,200);
});
test('revocation also cancels approved registrations not yet claimed',async()=>{
  const f=fixture(),started=await f.call('/mobile/pairings',{});
  const approval=await f.call('/bridge/pairings/approve',{code:started.body.code,staffId:'alice'},{token:secret});
  await f.call('/bridge/devices/'+approval.body.deviceId+'/revoke',{}, {token:secret});
  assert.equal((await f.call('/mobile/pairings/status',{}, {token:started.body.pollToken})).status,410);
});
test('forgetting phone revokes its registration permanently',async()=>{
  const f=fixture(),cookie=await f.pair();
  const result=await f.call('/mobile/logout',{}, {cookie});
  assert.match(result.setCookie,/Max-Age=0/);
  assert.equal((await f.call('/mobile/session',undefined,{cookie})).status,401);
});
test('upgrade invalidates old daily tokens without touching packages or submissions',()=>{
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/0001_mobile.sql',import.meta.url),'utf8'));
  db.prepare('INSERT INTO sessions VALUES(?,?,?,0)').run('old-hash','alice',NOW+999999);
  db.exec(readFileSync(new URL('../migrations/0002_registered_devices.sql',import.meta.url),'utf8'));
  assert.equal(db.prepare('SELECT revoked FROM sessions').get().revoked,1);
});
test('staff revocation invalidates existing session; oversized body rejected',async()=>{
  const f=fixture(),cookie=await f.pair(); await f.publish();
  assert.equal((await f.call('/mobile/order-lookup',{orderNumber:'x'.repeat(66000)},{cookie})).status,413);
  await f.call('/bridge/staff/revoke',{staffId:'alice'},{token:secret});
  assert.equal((await f.call('/mobile/session',undefined,{cookie})).status,401);
});
test('automatic allocation-click provenance and bridge recovery read stay scoped',async()=>{
  const f=fixture();
  assert.equal((await f.publish({sourceEvent:'first_check_allocate_clicked'})).status,200);
  const result=await f.call('/bridge/packages/'+id,undefined,{token:secret});
  assert.equal(result.body.package.sourceEvent,'first_check_allocate_clicked');
  assert.deepEqual(result.body.assignedStaffIds,['alice']);
  assert.equal((await f.call('/bridge/packages/'+id)).status,401);
  assert.equal((await f.publish({revision:2,sourceEvent:'allocation_confirmed'})).status,400);
});
