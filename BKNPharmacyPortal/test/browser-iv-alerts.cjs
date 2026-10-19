"use strict";
// Offline smoke test: actual content modules, mocked Chrome services, no Arcus API.
// Usage: node BKNPharmacyPortal/test/browser-iv-alerts.cjs [path-to-chrome]
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const root = path.resolve(__dirname, "../src/features/iv-worklist");

const chromePath = process.argv[2] || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "iv-alerts-test-"));
const stub = `
window.testErrors=[]; window.alerts=[];window.printed=[];window.intervals=[];
window.addEventListener('error',e=>testErrors.push(e.message));
window.alert=message=>alerts.push(message);
window.setInterval=(fn,ms)=>{intervals.push({fn,ms});return intervals.length;};
window.chrome={runtime:{sendMessage:async()=>({ok:true,ctx:{incusToken:'synthetic'}})}};
window.ivMock={gets:0,writes:[],reject:false,offline:false,rows:[{
 id:'IV-20261019-0001',date:'2026-10-19',status:'ordered',patientvisituid:'synthetic-visit',
 hn:'TEST-001',name:'Synthetic Patient',ward:'Ward 4',room:'401',slot:'18:00:00',
 dueAt:'2026-10-19T18:00:00+07:00',preparedBy:null,checkedBy:null,preparedAt:null,expiresAt:null,
 drug:{name:'Synthetic IV',dose:'1 g',solvent:'NSS 50 mL',stabilityHours:4},auditLog:[]
}]};
window.BKNData={getServerUrl:async()=>'',serverFetch:async(path,opts={})=>{
 if(path==='/api/iv-worklist/capabilities')return {ok:true,json:{actions:['resolve-duplicate','reschedule','acknowledge-order-alert','acknowledge-queue-notice'],orderMonitoring:true}};
 if(path==='/api/hm-atb-requests'||path==='/api/iv-staff')return {ok:true,json:[]};
 if(path==='/api/auth/me')return {ok:true,json:{name:'Preparer'}};
 if(!path.startsWith('/api/iv-worklist'))throw Error('Unexpected offline API '+path);
 if(opts.method==='PUT'){
  const body=JSON.parse(opts.body);ivMock.writes.push(body);
  if(ivMock.reject)return {ok:false,status:409,json:{error:'Synthetic save refusal'}};
  const row=ivMock.rows.find(r=>path.split('?')[0].endsWith('/'+r.id));
  if(!row)return {ok:false,status:404};
  if(body.action==='acknowledge-order-alert'){const event=row.orderAlerts.find(e=>e.id===body.alertId);event.acknowledgedAt=new Date().toISOString();event.acknowledgedBy=body.user;}
  if(body.action==='acknowledge-queue-notice'){row.queueAlertAcknowledgements ||= {};row.queueAlertAcknowledgements[body.noticeKey]={acknowledgedAt:new Date().toISOString(),acknowledgedBy:body.user,label:body.label};}
  if(body.action==='acknowledge-cancellation')row.cancellationAcknowledgedAt=new Date().toISOString();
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
const assets=['iv-worklist-core.js','iv-sticker-print.js','iv-user.js','page-iv-worklist.js','iv-order-monitor.js','page-iv-worklist.css'];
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
  const result = await call("Runtime.evaluate", {awaitPromise:true,returnByValue:true,expression:"(async()=>{\nconst check=(ok,msg)=>{if(!ok)throw Error(msg)},sleep=ms=>new Promise(r=>setTimeout(r,ms)),get=id=>document.getElementById(id);\nfor(let i=0;i<30&&!document.querySelector('.ivw-dose');i++)await sleep(50);\nconst text=()=>get('ivw-order-alert-list').textContent;\nivMock.rows[0].slot='20:00';ivMock.rows[0].drug.dose='2 g';ivMock.rows[0].drug.freq='Every 12 Hours';ivMock.rows[0].room='402';\nawait ivTest.reload();\nfor(const label of ['Administration time changed','Dose changed','Frequency changed','Room changed'])check(text().includes(label),label+' visible');\nconst n=get('ivw-order-alert-list').children.length;await ivTest.reload();check(get('ivw-order-alert-list').children.length===n,'unchanged refresh does not duplicate alerts');\nivMock.rows[0].orderAlerts=[{id:'source-event',label:'Administration time changed',type:'slots',from:['18:00'],to:['20:00'],ts:new Date().toISOString()}];\nawait ivTest.reload();const sourceLine=[...get('ivw-order-alert-list').children].find(line=>line.textContent.includes('18:00 \u2192 20:00'));check(sourceLine,'persistent source alert visible');\nsourceLine.querySelector('button').click();await sleep(50);check(ivMock.rows[0].orderAlerts[0].acknowledgedBy==='Preparer','source acknowledgement saved');\nawait ivTest.reload();check(!get('ivw-order-alert-list').querySelector('[data-alert-id=\"source-event\"]'),'acknowledged source alert stays dismissed');\nivMock.rows[0].status='cancelled';await ivTest.reload();check(text().includes('Order cancelled'),'unacknowledged cancellation visible');\nivMock.rows[0].status='preparing';ivMock.rows[0].expiresAt='2000-01-01T00:00:00Z';await ivTest.reload();check(text().includes('Prepared dose expired'),'expiry alert visible');\nconst expiryLine=[...get('ivw-order-alert-list').children].find(line=>line.textContent.includes('Prepared dose expired'));\nexpiryLine.querySelector('button').click();await sleep(80);\ncheck(Object.keys(ivMock.rows[0].queueAlertAcknowledgements || {}).length===1,'local acknowledgement saved on server');\nawait ivTest.reload();check(!text().includes('Prepared dose expired'),'expiry remains acknowledged after refresh');\nivMock.rows[0].expiresAt='2001-01-01T00:00:00Z';await ivTest.reload();check(text().includes('Prepared dose expired'),'new expiry alerts again');\nivMock.rows[0].orderAlerts.push({...ivMock.rows[0].orderAlerts[0],id:'duplicate-event',acknowledgedAt:null,acknowledgedBy:null});\nawait ivTest.reload();check(!text().includes('18:00 → 20:00'),'duplicate acknowledged source suppressed');\nconst base=BKNData.serverFetch;let scans=0;const calls=[];\nObject.assign(ivMock.rows[0],{patientuid:'a'.repeat(24),patientvisituid:'b'.repeat(24),visitNo:'I48-26-000001'});await ivTest.reload();\nBKNData.serverFetch=async(path,opts={})=>{\n if(path.endsWith('/scan-roster'))return {ok:true,json:{patients:[{...ivMock.rows[0]}],hasMore:false}};\n if(path.endsWith('/scan-patient')){const body=JSON.parse(opts.body);calls.push(body);scans++;return {ok:true,json:{alerts:scans===1?1:0}};}\n return base(path,opts);\n};\nawait IVOrderMonitor.check();check(calls.length===1&&calls[0].monitor&&calls[0].force&&!calls[0].apply,'monitor forces fresh read-only request');\ncheck(get('ivw-arcus-monitor-status').textContent.includes('checked 1 admissions'),'successful coverage shown');\nBKNData.serverFetch=async(path,opts)=>path.endsWith('/scan-patient')?{ok:false,status:502,json:{error:'Synthetic incomplete orders'}}:path.endsWith('/scan-roster')?{ok:true,json:{patients:[{...ivMock.rows[0]}],hasMore:false}}:base(path,opts);\nawait IVOrderMonitor.check();check(get('ivw-arcus-monitor-status').textContent.includes('Coverage incomplete'),'order fetch failure shows incomplete coverage');\nchrome.runtime.sendMessage=async()=>({ok:false,error:'No ArcusAir session'});\nawait IVOrderMonitor.check();check(get('ivw-arcus-monitor-status').textContent.includes('No ArcusAir session'),'session loss shown explicitly');\ncheck(testErrors.length===0,testErrors.join(';'));\nreturn {passed:['durable local acknowledgement','acknowledged expiry survives refresh','new expiry re-alerts','duplicate acknowledged source suppressed','time/dose/frequency/room alerts','no duplicate refresh alerts','persistent source alerts','saved acknowledgement','cancellation alert','expiry alert','fresh read-only monitor','coverage status','partial failure status','missing session status']};\n})()"});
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
  if (resolved.startsWith(path.resolve(os.tmpdir()) + path.sep) && path.basename(resolved).startsWith("iv-alerts-test-")) {
    try { fs.rmSync(resolved, {recursive:true,force:true,maxRetries:3,retryDelay:250}); } catch (_) {}
  }
});
