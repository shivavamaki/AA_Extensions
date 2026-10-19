'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../../pharmacy_server/www/static/hm-hosted.js'),'utf8');
const id='a'.repeat(32);
let record={id,status:'ready',revision:2,request:{reportType:'home-med-ipd',identity:{patientUid:'p',visitUid:'v'}},source:{ok:true,patient:{},meds:[]},edits:{}};
let conflict=false;
function boot(resume=false, creationGate=null, handoff="") {
 const handlers={},calls=[];let button,received;
 function element(tag){return {tag,textContent:'',disabled:false,hidden:false,setAttribute(){},append(){},querySelector(){return this},addEventListener(n,f){this[n==='click'?'_click':n]=f},click(){if(this._click)return this._click({preventDefault(){}})}};}
 const revert={};
 const sandbox={URL,URLSearchParams,AbortSignal,structuredClone,setTimeout,console,location:{hash:handoff ? '#handoff='+handoff : '',origin:'http://localhost',href:'http://localhost/hm.html'+(resume?'?report='+id:''),search:resume?'?report='+id:''},history:{replaceState(a,b,u){sandbox.location.href=String(u)}},document:{createElement(t){const e=element(t);if(t==='button')button=e;return e},querySelector(){return {prepend(){}}},getElementById(){return revert}},HMReportBoundary:{fromLegacy(m){return {request:{schemaVersion:1,reportType:'home-med-ipd',identity:{patientUid:m.context.patientuid,visitUid:m.context.patientvisituid}}}}}};
 sandbox.window=sandbox;sandbox.opener={postMessage(){}};sandbox.addEventListener=(n,f)=>handlers[n]=f;
 sandbox.fetch=async(url,opts)=>{
  calls.push({url,opts});const body=opts.body?JSON.parse(opts.body):{};
  if(url==='/api/report-sessions'&&opts.method==='POST') { assert.equal(body.context.incusToken,'arcus-secret'); if(creationGate) await creationGate; }
  if(url.endsWith('/edits')){
   if(conflict)return {ok:false,json:async()=>({error:'Revision conflict'})};
   assert.equal(body.expectedRevision,record.revision);record={...record,revision:record.revision+1,edits:body.edits};
  }
  if(url.endsWith('/refresh'))record={...record,revision:record.revision+2,edits:{}};
  return {ok:true,json:async()=>structuredClone(record)};
 };
 vm.createContext(sandbox);vm.runInContext(code,sandbox);
 sandbox.HMHosted.subscribe('LOAD_MED_TABLE','payload_sheet',m=>received=m);
 return {sandbox,calls,revert,button,handlers,get received(){return received}};
}
(async()=>{
 const b=boot();
 const message={type:'HM_PILOT_CONTEXT',context:{patientuid:'p',patientvisituid:'v',incusToken:'arcus-secret'}};
 b.handlers.message({source:{},origin:'chrome-extension://test',data:message});
 await b.button.click();assert.equal(b.calls.length,0,'untrusted sender must not set context');
 b.handlers.message({source:b.sandbox.opener,origin:'https://arcusair.bdms.co.th',data:message});
 await new Promise(resolve=>setTimeout(resolve,10));
 await b.button.click();assert.equal(b.received.context.patientuid,'p');
 assert(b.sandbox.location.href.endsWith('?report='+id));assert(!b.sandbox.location.href.includes('secret'));
 await b.sandbox.BKNData.saveMedCache('p','v',{meds:[{code:'test',quantity:'2',instruction:'edited'}]});
 assert.equal(record.edits.medicines[0].quantity,'2');
 const r=boot(true);await r.button.click();await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(r.revert.disabled,true);assert.equal(r.received.context.incusToken,undefined);
 const cached=await r.sandbox.BKNData.loadMedCache();assert.equal(cached.meds[0].instruction,'edited');
 assert(!r.calls.some(c=>c.url==='/api/report-sessions'));
 const refresh=await r.sandbox.BKNData.serverFetch('/api/report/home-med-api',{body:JSON.stringify({forceLive:true})});assert.equal(refresh.ok,false);
 await r.sandbox.BKNData.saveMedCache('p','v',{meds:[]});
 const empty=boot(true);await empty.button.click();await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal((await empty.sandbox.BKNData.loadMedCache()).meds.length,0);
 conflict=true;await r.sandbox.BKNData.saveMedCache('p','v',{meds:[]});
 const writes=r.calls.filter(c=>c.url.endsWith('/edits')).length;
 await r.sandbox.BKNData.saveMedCache('p','v',{meds:[]});assert.equal(r.calls.filter(c=>c.url.endsWith('/edits')).length,writes);
 conflict=false;
 let release;
 const creationGate=new Promise(resolve=>release=resolve);
 const staged=boot(false,creationGate);
 staged.handlers.message({source:staged.sandbox.opener,origin:'https://arcusair.bdms.co.th',data:message});
 assert.equal(staged.received.context.patientuid,'p','patient shell receives context before report creation completes');
 let reportReturned=false;
 const pending=staged.sandbox.BKNData.serverFetch('/api/report/home-med-api').then(value=>{reportReturned=true;return value});
 await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(reportReturned,false,'medications wait for the source snapshot');
 release();
 assert.equal((await pending).json.ok,true);
 const nonce='b'.repeat(32);
 const isolated=boot(false,null,nonce);
 isolated.handlers.message({source:null,origin:'https://arcusair.bdms.co.th',data:{...message,handoff:'c'.repeat(32)}});
 assert.equal(isolated.received,undefined,'wrong handoff must be rejected');
 isolated.handlers.message({source:null,origin:'https://untrusted.invalid',data:{...message,handoff:nonce}});
 assert.equal(isolated.received,undefined,'untrusted origin must be rejected');
 isolated.handlers.message({source:null,origin:'https://arcusair.bdms.co.th',data:{...message,handoff:nonce}});
 await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(isolated.received.context.patientuid,'p','verified content-script message with null source must load');
 const noNonce=boot();
 noNonce.handlers.message({source:null,origin:'https://arcusair.bdms.co.th',data:message});
 assert.equal(noNonce.received,undefined,'null source without handoff must be rejected');
 const debugText=isolated.sandbox.HMDebug.export();
 assert(debugText.includes('handoff.received'));
 assert(debugText.includes('context.accepted'));
 assert(debugText.includes('request.start'));
 assert(!debugText.includes('arcus-secret'),'debug log must not contain credentials');
 assert(!debugText.includes(nonce),'debug log must not contain handoff token');
 assert(!debugText.includes(id),'debug log must redact report capability ID');
 assert(noNonce.sandbox.HMDebug.logs.some(row=>row.stage==='handoff.received' && row.accepted===false));
 console.log('PASS: hosted handoff validation, public build, edit/save, saved-session reopen, token-free URL, refresh guard and conflict stop');
})().catch(e=>{console.error(e);process.exitCode=1});
