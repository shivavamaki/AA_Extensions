"use strict";
// Offline smoke test: actual content modules, mocked Chrome services, no Arcus API.
// Usage: node BKNPharmacyPortal/test/browser-iv-queue.cjs [path-to-chrome]
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const root = path.resolve(__dirname, "../src/features/iv-worklist");

const chromePath = process.argv[2] || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "iv-queue-test-"));
const stub = `
window.testErrors=[]; window.alerts=[];window.printed=[];window.intervals=[];
window.addEventListener('error',e=>testErrors.push(e.message));
window.alert=message=>alerts.push(message);
window.setInterval=(fn,ms)=>{intervals.push({fn,ms});return intervals.length;};
window.ivMock={gets:0,writes:[],reject:false,offline:false,rows:[{
 id:'IV-20261019-0001',date:'2026-10-19',status:'ordered',patientvisituid:'synthetic-visit',
 hn:'TEST-001',name:'Synthetic Patient',ward:'Ward 4',room:'401',slot:'18:00:00',
 dueAt:'2026-10-19T18:00:00+07:00',preparedBy:null,checkedBy:null,preparedAt:null,expiresAt:null,
 drug:{name:'Synthetic IV',dose:'1 g',solvent:'NSS 50 mL',stabilityHours:4},auditLog:[]
}]};
window.BKNData={getServerUrl:async()=>'',serverFetch:async(path,opts={})=>{
 if(path==='/api/iv-worklist/capabilities')return {ok:true,json:{actions:['resolve-duplicate','reschedule','acknowledge-order-alert'],orderMonitoring:true}};
 if(path==='/api/hm-atb-requests'||path==='/api/iv-staff')return {ok:true,json:[]};
 if(path==='/api/auth/me'){await new Promise(r=>setTimeout(r,600));return {ok:true,json:{name:'Preparer'}};}
 if(!path.startsWith('/api/iv-worklist'))throw Error('Unexpected offline API '+path);
 if(opts.method==='PUT'){
  const body=JSON.parse(opts.body);ivMock.writes.push(body);
  if(ivMock.reject)return {ok:false,status:409,json:{error:'Synthetic save refusal'}};
  const row=ivMock.rows.find(r=>path.split('?')[0].endsWith('/'+r.id));
  if(!row)return {ok:false,status:404};
  if(body.fields){for(const [key,value] of Object.entries(body.fields)){
    if(key==='solvent')row.drug.solvent=value;else if(key!=='expiresAt')row[key]=value;
  }if(body.fields.preparedAt)row.expiresAt=IVWorklistCore.computeExpiry(row.preparedAt,row.drug.stabilityHours);}
  if(body.status)row.status=body.status;
  return {ok:true,status:200,json:structuredClone(row)};
 }
 ivMock.gets++;
 if(ivMock.offline)throw Error('Synthetic connection failure');
 return {ok:true,status:200,json:structuredClone(ivMock.rows)};
}};
`;
const assets=['iv-worklist-core.js','iv-sticker-print.js','iv-user.js','page-iv-worklist.js','page-iv-worklist.css'];
const scripts=assets.filter(file=>file.endsWith('.js')).map(file=>'<script src="/'+file+'"></script>').join('\n');
const html=fs.readFileSync(path.join(root,'page-iv-worklist.html'),'utf8')
 .replace(/<script[\s\S]*?<\/script>/g,'')
 .replace('</body>','<script>'+stub+'</script>'+scripts+'</body>');
const server=http.createServer((req,res)=>{
 const file=req.url.slice(1).split('?')[0];
 if(!file){res.setHeader('Content-Type','text/html');return res.end(html);}
 if(!assets.includes(file)){res.statusCode=404;return res.end();}
 res.setHeader('Content-Type',file.endsWith('.css')?'text/css':'text/javascript');
 let body=fs.readFileSync(path.join(root,file),'utf8');
 if(file==='page-iv-worklist.js')body=body.replace("  // ── Wiring", "  window.ivTest={state,reload,saveFields,printRows,markDirty};\n  // ── Wiring");
 res.end(body);
});
let browser, socket;
(async () => {
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  browser = spawn(chromePath, [
    "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--disable-extensions", "--no-proxy-server",
    "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank",
  ], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
  const endpoint = await new Promise((resolve, reject) => {
    let log = "";
    const timeout = setTimeout(() => reject(Error("Chrome startup timeout")), 20000);
    browser.on("error", reject);
    browser.stderr.on("data", chunk => {
      log += chunk;
      const match = log.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) { clearTimeout(timeout); resolve(match[1]); }
    });
  });
  const origin = new URL(endpoint).origin.replace("ws:", "http:");
  const tab = await (await fetch(origin + "/json/new?about:blank", {method:"PUT"})).json();
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await once(socket, "open");
  let seq = 0;
  const pending = new Map();
  socket.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    if (!message.id) return;
    const waiter = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) waiter.reject(Error(message.error.message));
    else waiter.resolve(message.result);
  });
  function call(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++seq; pending.set(id, {resolve,reject});
      socket.send(JSON.stringify({id,method,params}));
    });
  }
  await call("Page.enable");
  await call("Page.navigate", {url:"http://127.0.0.1:" + server.address().port + "/#!/pharmacy/dispenseworkbench/pharmacy/dispense"});
  await new Promise(resolve => setTimeout(resolve, 1000));
  const result = await call("Runtime.evaluate", {awaitPromise:true,returnByValue:true,expression:"(async()=>{\nconst check=(ok,msg)=>{if(!ok)throw Error(msg)},sleep=ms=>new Promise(r=>setTimeout(r,ms));\nconst get=id=>document.getElementById(id);\nfor(let i=0;i<40&&!document.querySelector('.ivw-dose');i++)await sleep(50);\ncheck(!!document.querySelector('.ivw-dose'),'queue loaded');\nget('ivw-filters-toggle').click();check(get('ivw-filters-toggle').getAttribute('aria-expanded')==='true','filters respond while identity request pending');\ncheck(document.querySelector('.ivw-slot').textContent==='18:00:00','seconds normalized once');\nIVUser.state.checkedBy='Checker';\ndocument.querySelector('.ivw-dose').click();\ncheck(ivMock.writes.length===0,'opening dose never signs or saves');\ncheck(!get('ivw-d-prep-by').value&&!get('ivw-d-check-by').value,'signatures remain blank');\nfor(const key of ['printIpd','printSmall','printBoth'])IVSticker[key]=rows=>printed.push({key,rows:structuredClone(rows)});\nIVSticker.printReport=groups=>printed.push({key:'report',groups:structuredClone(groups)});\nconst row=ivTest.state.rows[0];\nconst action=[...get('ivw-d-actions').querySelectorAll('button')].find(b=>b.textContent.includes('Pending'));\ncheck(!!action,'prepare button available');action.click();\ncheck(action.disabled&&action.textContent.includes('Saving'),'immediate status feedback');\nawait sleep(100);\ncheck(ivTest.state.rows[0].status==='pending','status saved');\ncheck(!get('ivw-d-actions').textContent.includes('Pending'),'drawer actions update after save');\nivMock.rows[0].status='ordered';await ivTest.reload();\nivMock.reject=true;\nconst sol=get('ivw-d-solvent-in');sol.value='UNSAVED';sol.dispatchEvent(new Event('input'));sol.dispatchEvent(new Event('change'));sol.blur();\nawait sleep(100);\ncheck(row.drug.solvent==='NSS 50 mL','failed edit rolls back stored solvent');\ncheck(alerts.some(t=>t.includes('not saved'))&&!get('ivw-error-popup').hidden,'failed edit is visible');\nivMock.reject=false;\nconst mix=get('ivw-global-mixed');mix.value='2026-10-19T13:30';mix.dispatchEvent(new Event('change'));\nivMock.reject=true;\nawait ivTest.printRows([row],'ipd');\ncheck(printed.length===0&&!ivMock.rows[0].preparedAt,'failed mix save blocks printing');\nivMock.reject=false;\nawait ivTest.printRows([row],'ipd');\ncheck(printed.length===1,'label printed');\ncheck(ivMock.rows[0].preparedAt&&printed[0].rows[0].preparedAt===ivMock.rows[0].preparedAt,'mix time saved before label');\ncheck(printed[0].rows[0].expiresAt===ivMock.rows[0].expiresAt,'printed expiry equals stored expiry');\nconst originalMix=ivMock.rows[0].preparedAt;\nmix.value='2026-10-20T13:30';mix.dispatchEvent(new Event('change'));\nawait ivTest.printRows([row],'small');\ncheck(ivMock.rows[0].preparedAt===originalMix&&printed.at(-1).rows[0].preparedAt===originalMix,'existing preparation preserved on reprint');\nconst count=printed.length;\nawait ivTest.printRows([row],'report');\ncheck(printed.length===count,'no unready doses on send sheet');\n// Poll fetches server changes, not just a redraw.\nivMock.rows[0].room='402';const before=ivMock.gets;\nawait intervals.find(item=>item.ms===30000).fn();await sleep(100);\ncheck(ivMock.gets>before&&ivTest.state.rows[0].room==='402','poll fetches updated server rows');\n// Drafts survive polling; queued edits preserve request order.\nconst draft=ivTest.state.rows[0];ivTest.markDirty(draft);draft.note='draft';\nawait ivTest.reload();check(draft.note==='draft','poll preserves unsaved drafts');\nawait ivTest.saveFields(draft,{note:'draft'});\nawait ivTest.reload();\nivMock.offline=true;const n=ivTest.state.rows.length;await ivTest.reload();\ncheck(ivTest.state.rows.length===n&&!get('ivw-error-popup').hidden,'offline retains rows and shows stale warning');\nivMock.offline=false;\nivMock.rows[0].status='cancelled';await ivTest.printRows([draft],'both');\ncheck(printed.length===count,'fresh cancellation prevents stale label printing');\n// Send report requires ward selection and explicit dispatch confirmation.\nObject.assign(ivMock.rows[0],{status:'checked',preparedBy:'Preparer',checkedBy:'Checker',preparedAt:new Date().toISOString(),expiresAt:new Date(Date.now()+86400000).toISOString()});\nivMock.rows.push({...structuredClone(ivMock.rows[0]),id:'IV-20261019-0002',ward:'Ward 5',room:'501'});\nivMock.rows.push({...structuredClone(ivMock.rows[0]),id:'IV-20261019-0003',ward:'Ward 4',room:'402'});\nawait ivTest.reload();get('ivw-print-report').click();await sleep(80);\nlet modal=get('ivw-report-dialog');check(!!modal,'report opens ward popup');\ncheck(modal.querySelector('.ivw-report-actions .ivw-btn-primary').disabled,'print disabled until ward selected');\nlet ward=modal.querySelector('input[value=\"Ward 4\"]');ward.checked=true;ward.dispatchEvent(new Event('change'));\nlet dose=modal.querySelector('[data-dose-id=\"IV-20261019-0003\"]');dose.checked=false;dose.dispatchEvent(new Event('change'));\ncheck(ward.indeterminate,'ward shows partial dose selection');\nconst remaining=modal.querySelector('[data-dose-id=\"IV-20261019-0001\"]');remaining.checked=false;remaining.dispatchEvent(new Event('change'));\ncheck(modal.querySelector('.ivw-report-actions .ivw-btn-primary').disabled,'zero doses disables printing');\nremaining.checked=true;remaining.dispatchEvent(new Event('change'));\nconst beforeReport=printed.length;modal.querySelector('.ivw-report-actions .ivw-btn-primary').click();await sleep(120);\ncheck(printed.length===beforeReport+1,'selected ward report printed');\ncheck(ivMock.rows[0].status==='sent'&&ivMock.rows[1].status==='checked'&&ivMock.rows[2].status==='checked','only selected dose marked sent');\ncheck(printed.at(-1).groups.reduce((n,group)=>n+group.rows.length,0)===1,'only selected dose printed');\nlet warnings=0;window.confirm=()=>{warnings++;return false;};\nget('ivw-print-report').click();await sleep(80);modal=get('ivw-report-dialog');ward=modal.querySelector('input[value=\"Ward 4\"]');ward.checked=true;ward.dispatchEvent(new Event('change'));\ncheck(modal.textContent.includes('SENT'),'popup identifies sent doses');modal.querySelector('.ivw-report-actions .ivw-btn-primary').click();await sleep(100);\ncheck(warnings===1&&printed.length===beforeReport+1,'reprint cancellation respected');\nwindow.confirm=()=>{warnings++;return true;};get('ivw-print-report').click();await sleep(80);modal=get('ivw-report-dialog');ward=modal.querySelector('input[value=\"Ward 4\"]');ward.checked=true;ward.dispatchEvent(new Event('change'));modal.querySelector('.ivw-report-actions .ivw-btn-primary').click();await sleep(100);\ncheck(warnings===2&&printed.length===beforeReport+2,'reprint override allowed');\ncheck(testErrors.length===0,testErrors.join(';'));\nreturn {passed:['individual dose selection','partial ward selection','zero dose guard','unselected doses unchanged','ward selection popup','dispatch selected doses only','sent markers','reprint warning and override','controls before identity lookup','immediate status feedback','updated drawer actions','read-only drawer','normalized times','failed save rollback','visible save failure','persisted mix time','failed mix save blocks print','matching printed expiry','preserved reprint time','ready-only send sheet','server polling','draft protection','offline stale warning','fresh cancellation check']};\n})()"});
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  console.log(JSON.stringify(result.result.value, null, 2));
  if (process.env.AUTOMATE_SCREENSHOT) {
    const bounds = await call("Runtime.evaluate", {returnByValue:true,expression:"(()=>{const r=document.getElementById('arcus-auto-panel').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,scale:1}})()"});
    const shot = await call("Page.captureScreenshot", {format:"png",clip:bounds.result.value});
    fs.writeFileSync(process.env.AUTOMATE_SCREENSHOT,Buffer.from(shot.data,"base64"));
  }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  socket?.close();
  browser?.kill();
  server.close();
  if (browser && browser.exitCode === null) await Promise.race([once(browser,"exit"), new Promise(r=>setTimeout(r,3000))]);
  // Only remove the exact unique directory this test created under the OS temp root.
  const resolved = path.resolve(profile);
  if (resolved.startsWith(path.resolve(os.tmpdir()) + path.sep) && path.basename(resolved).startsWith("iv-queue-test-")) {
    try { fs.rmSync(resolved, {recursive:true,force:true,maxRetries:3,retryDelay:250}); } catch (_) {}
  }
});
