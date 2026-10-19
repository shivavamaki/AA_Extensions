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
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "iv-dashboard-test-"));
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
const assets=['iv-worklist-core.js','iv-dashboard-core.js','page-iv-dashboard.js','page-iv-worklist.css'];
const scripts=assets.filter(file=>file.endsWith('.js')).map(file=>'<script src="/'+file+'"></script>').join('\n');
const html=fs.readFileSync(path.join(root,'page-iv-dashboard.html'),'utf8')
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
  const expression=`(async()=>{
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const check=(ok,message)=>{if(!ok)throw Error(message);};
    for(let i=0;i<40&&!document.querySelector('#ivd-tracking details');i++)await wait(50);
    check(!!document.querySelector('#ivd-tracking details'),'tracking renders');
    ivMock.rows[0].preparedAt='2026-10-19T12:00:00+07:00';ivMock.rows[0].preparedBy='Synthetic mixer';
    ivMock.rows[0].acceptedAt='2026-10-19T11:00:00+07:00';
    ivMock.rows[0].auditLog=[{ts:'2026-10-19T11:00:00+07:00',action:'Accepted into worklist',user:'Synthetic receiver'}];
    ivMock.rows[0].arcusCheckLog=[{ts:'2026-10-19T12:02:00+07:00',ok:true,alerts:0}];
    document.getElementById('ivd-refresh').click();await wait(100);
    check(document.getElementById('ivd-users').textContent.includes('Synthetic mixer'),'workload displays worker');
    check(document.getElementById('ivd-acknowledgements').textContent.includes('Synthetic receiver'),'acceptance history displays actor');
    check(document.getElementById('ivd-log').textContent.includes('Checked orders'),'check history displays');
    check(document.getElementById('ivd-total').textContent==='1','prepared statistic');
    ivMock.offline=true;document.getElementById('ivd-refresh').click();await wait(100);
    check(document.getElementById('ivd-total').textContent==='1','failure preserves statistics');
    check(document.getElementById('ivd-updated').textContent.includes('failed'),'failure visible');
    check(testErrors.length===0,testErrors.join(';'));
    return {passed:['tracking renders','user workload','acceptance history','check history','prepared statistic','offline preserves data','visible refresh failure']};
  })()`;
  const result=await call('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression});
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
  if (resolved.startsWith(path.resolve(os.tmpdir()) + path.sep) && path.basename(resolved).startsWith("iv-dashboard-test-")) {
    try { fs.rmSync(resolved, {recursive:true,force:true,maxRetries:3,retryDelay:250}); } catch (_) {}
  }
});
