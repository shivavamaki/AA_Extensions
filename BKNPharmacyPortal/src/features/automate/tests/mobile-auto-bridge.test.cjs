const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const event=()=>({eventId:'evt_'+'a'.repeat(32),sourceEvent:'first_check_allocate_clicked',orderNumber:'I-SYNTHETIC',
 sourceCapturedAt:new Date().toISOString(),medicineRows:[{rowId:'1',code:'CODE',sourceChecked:false}]});
function setup(fail=false){
 let listener,alarm;const state={},requests=[];
 const chrome={runtime:{onMessage:{addListener:fn=>listener=fn}},storage:{local:{get:async key=>({[key]:structuredClone(state[key])}),set:async value=>Object.assign(state,structuredClone(value))}},
 alarms:{create(){},onAlarm:{addListener:fn=>alarm=fn}}};
 const fetch=async(url,options)=>{requests.push({url,options});if(fail)throw Error('offline');return {ok:true,json:async()=>({eventId:'evt_'+'a'.repeat(32),state:'queued',message:'saved'})};};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../mobile-auto-bridge.js'),'utf8'),{chrome,fetch,AbortSignal,TextEncoder,URL,Date});
 const send=(message,url='https://arcusair.bdms.co.th/')=>new Promise(resolve=>listener(message,{tab:{id:1,url},frameId:0},resolve));
 return {send,state,requests};
}
test('persists minimal event before forwarding; removes only after durable server response',async()=>{
 const f=setup(),result=await f.send({type:'paperlessAutoPublish',event:event()});
 assert.equal(result.ok,true);assert.equal(result.state,'queued');
 assert.equal(f.requests.length,1);assert.equal(Object.keys(f.state['mobile.auto.outbox']).length,0);
 assert.ok(!JSON.stringify(f.requests).includes('Authorization'));
});
test('network failure keeps original event for automatic retry',async()=>{
 const f=setup(true),body=event(),result=await f.send({type:'paperlessAutoPublish',event:body});
 assert.equal(result.ok,false);assert.deepEqual(f.state['mobile.auto.outbox'][body.eventId],body);
});
test('rejects non-Arcus senders and unexpected patient fields without forwarding',async()=>{
 const f=setup();
 assert.equal((await f.send({type:'paperlessAutoPublish',event:event()},'https://other.example')).ok,false);
 assert.equal((await f.send({type:'paperlessAutoPublish',event:{...event(),patientName:'PRIVATE'}})).ok,false);
 assert.equal(f.requests.length,0);
});
