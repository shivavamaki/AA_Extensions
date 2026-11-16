const {test}=require('node:test');
const assert=require('node:assert/strict');
const {build}=require('../mobile-package.js');
const now=Date.parse('2026-10-20T08:00:00Z');
const fixture=()=>({active:true,busy:false,prescription:'I-SYNTHETIC',updatedAt:new Date(now).toISOString(),patientName:'never export',events:[{patientName:'never export'}],medicines:[{code:'CODE-1',checked:false,name:'never export'},{code:'CODE-1',checked:true}]});
test('minimal export preserves repeated codes and explicit assignments',()=>{
 const result=build(fixture(),'IPD_Mobile, IPD_Mobile',null,now,()=> 'a'.repeat(32));
 assert.deepEqual(result.package.assignedStaffIds,['IPD_Mobile']);
 assert.equal(result.package.medicineRows.length,2);
 assert.deepEqual(result.package.medicineRows.map(r=>r.rowId),['1','2']);
 assert.ok(!JSON.stringify(result).includes('never export'));
});
test('same daily order advances revision; next day gets new identity',()=>{
 const first=build(fixture(),'staff',null,now,()=> 'a'.repeat(32));
 const next=build(fixture(),'staff',first.identity,now);
 assert.equal(next.package.packageId,first.package.packageId);assert.equal(next.package.revision,2);
 const tomorrow=now+86400000,snapshot={...fixture(),updatedAt:new Date(tomorrow).toISOString()};
 assert.equal(build(snapshot,'staff',first.identity,tomorrow,()=> 'b'.repeat(32)).package.revision,1);
});
test('stale, busy, finalized, empty, or unassigned snapshots cannot export',()=>{
 for(const change of [{busy:true},{pendingFinal:{}},{medicines:[]},{active:false},{updatedAt:'2026-10-19T00:00:00Z'}])
  assert.throws(()=>build({...fixture(),...change},'staff',null,now));
 assert.throws(()=>build(fixture(),'',null,now));
});
