const test=require('node:test');
const assert=require('node:assert/strict');
const D=require('../src/features/iv-worklist/iv-dashboard-core.js');
const row={id:'synthetic',ward:'Ward 9',room:'914',acceptedAt:'2026-10-19T10:00:00+07:00',preparedAt:'2026-10-19T10:10:00+07:00',preparedBy:'Mixer',checkedAt:'2026-10-19T10:20:00+07:00',checkedBy:'Checker',auditLog:[{action:'Accepted into worklist',ts:'2026-10-19T10:00:00+07:00',user:'Receiver'}],orderAlerts:[{label:'Time changed',from:['23:59'],to:['14:00'],ts:'2026-10-19T11:00:00+07:00',acknowledgedAt:'2026-10-19T11:05:00+07:00',acknowledgedBy:'Reviewer'}]};
test('acceptance and acknowledgement retain staff and timestamps',()=>{
 const events=D.acknowledgements([row]);assert.equal(events.length,2);
 assert.equal(events[0].user,'Reviewer');assert.equal(events[0].ts,row.orderAlerts[0].acknowledgedAt);
 assert.equal(events[1].user,'Receiver');
});
test('workload counts each dose once per stage and credits the correct worker',()=>{
 const users=D.workload([{...row,auditLog:[...row.auditLog,...row.auditLog]}]);
 assert.equal(users.find(u=>u.name==='Receiver').Accepted,1);
 assert.equal(users.find(u=>u.name==='Mixer').Prepared,1);
 assert.equal(users.find(u=>u.name==='Checker').Checked,1);
 assert.equal(users.find(u=>u.name==='Reviewer').acknowledgements,1);
 assert.equal(users.find(u=>u.name==='Mixer').Sent,0);
});
test('tracking groups wards and sorts room numbers naturally without mutating source',()=>{
 const rows=[{ward:'Ward 10',room:'1'},{ward:'Ward 9',room:'12'},{ward:'Ward 9',room:'2'}];
 assert.deepEqual(D.tracking(rows).map(r=>r.room),['2','12','1']);assert.equal(rows[0].room,'1');
});
test('check log retains every success and failure timestamp',()=>{
 const checks=[{ts:'2026-10-19T12:00:00+07:00',ok:true,alerts:0},{ts:'2026-10-19T12:02:00+07:00',ok:false,error:'Unavailable'}];
 const events=D.activity([{...row,arcusCheckLog:checks}]);
 assert.equal(events.filter(e=>e.user==='ArcusAir automatic check').length,2);
 assert(events[0].action.includes('failed'));assert.equal(events[0].ts,checks[1].ts);
});
