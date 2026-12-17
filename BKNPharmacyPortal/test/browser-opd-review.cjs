async (page) => {
await page.goto('about:blank');
await page.setViewportSize({width:1400,height:900});
const errors=[]; page.on('pageerror', e=>errors.push(e.message));
const source=String.raw`\\10.134.10.70\Pharmacy\EXT\BKNPharmacyPortal\src`;
await page.route('https://arcusair.bdms.co.th/**', r=>r.fulfill({contentType:'text/html',body:`<html><body><div id="roleHeader" layout="column" show-gt-sm class="font-size-14-imp ng-binding">BANGKOK HOSPITAL KHON KAEN - Outpatient Pharmacy (Floor 1) - Assistant</div><md-content ng-if="vm.showdetailspanel" class="stickydiv" style="display:block"><div class="ng-isolate-scope flex-initial"><patient-emr-banner>HN SYNTHETIC-A</patient-emr-banner><h4>Order Details (SYNTHETIC-A)</h4><h4 ng-if="vm.otherorders.length &gt; 0">Other Orders</h4><h4>Patient Tracking</h4></div></md-content></body></html>`}));
await page.route('https://extension.test/note', r=>r.fulfill({contentType:'text/html',body:'<html><body></body></html>'}));
for (const script of ['core/messages.js','core/dom.js','features/home-med/opd-embed.js','features/home-med/page-home-med.js']) {
  await page.route('https://extension.test/'+script, r=>r.fulfill({path:source+'\\'+script.replaceAll('/','\\')}));
}
await page.route('https://extension.test/frame', r=>r.fulfill({contentType:'text/html',body:`<html><head><style>
#histList{box-sizing:border-box;height:75px;overflow:auto}.hist-hidden,.hist-collapsed{display:none}.hist-hot{background:lavender}
</style></head><body><section id="histPanel"><div id="histList"></div></section>
<script src="/core/messages.js"></script><script src="/core/dom.js"></script>
<script src="/features/home-med/opd-embed.js"></script><script src="/features/home-med/page-home-med.js"></script><script>
const subscribe = HMEmbed.subscribe;
HMEmbed.subscribe = (type,key) => subscribe(type,key,message=>{
  window.syntheticReviewContext = message.context;
  const common={drug:'Synthetic medication',code:'SAME-CODE'};
  renderVisitHistory([
    {visitDate:'2026-12-14',meds:[common,{drug:'Synthetic compounded B',code:'011001'}]},
    {visitDate:'2026-12-12',meds:[{drug:'Synthetic unrelated',code:'UNRELATED'}]},
    {visitDate:'2026-12-10',meds:[{drug:'Synthetic compounded A',code:'011001'},common]},
  ]);
  HMEmbed.summary({vitals:[{key:'WT',value:'60',unit:'kg'}],currentCcHpi:[{at:new Date().toISOString(),department:'Synthetic clinic',complaints:['Synthetic CC'],hpi:'Synthetic HPI'},{at:'2000-01-01T00:00:00Z',complaints:['Old CC'],hpi:''}],visits:[{isCurrent:true,department:'Synthetic clinic',complaint:'Example complaint'}]});
});
</script></body></html>`}));
await page.goto('https://arcusair.bdms.co.th/#!/pharmacy/dispenseworkbench/pharmacy/dispense');
await page.evaluate(()=>{
window.chrome={runtime:{getURL:path=> 'https://extension.test/'+(path.endsWith('opd-note.html')?'note':'frame'),sendMessage:(message,reply)=>reply({ok:true,json:message.url.includes('getallorderitem')?{orderitems:[{patientorderitems:{_id:'c'.repeat(24)}}]}:{labresult:[{_id:'synthetic-lab',patientuid:'a'.repeat(24),patientvisituid:'b'.repeat(24),resultdate:new Date().toISOString(),orderitemuid:{name:'Synthetic lab panel'},resultvalues:[{name:'Synthetic test',resultvalue:'12',HLN:'H',uomuid:{valuedescription:'units'}}]}]}})}};
window.chrome.runtime.id='synthetic-extension';
window.MedicationJourney={extractAngularContextFromPage:async()=>({_raw:{dispensePanel:{patientuid:'a'.repeat(24),patientvisituid:'b'.repeat(24),hn:'SYNTHETIC'},arcusHdrs:{'incus-token':'synthetic'},UserContext:{DisplayName:'Synthetic Pharmacist'}}})};
const savedChecks=new Map();
window.BKNData={serverFetch:async (path,{body})=>{
  if(path!=='/api/opd-medication-check')throw Error('Unexpected API request');
  if(window.checkServerUnavailable)return {ok:false,status:401};
  const previous=savedChecks.get(body.orderKey);
  if(body.action==='log')return {ok:true,json:{checks:(previous?.checkedRows || []).map(index=>({
    row:index+1,medicine:'Synthetic medication',checkedAt:previous.savedAt,pharmacistName:'Synthetic Pharmacist',
  }))}};
  const rows=new Set(previous?.storedSnapshot===body.snapshot ? previous.checkedRows : []);
  if('row' in body){
    if(body.pharmacistName!=='Synthetic Pharmacist')throw Error('Missing signed-in pharmacist');
    if(body.checked) rows.add(body.row); else rows.delete(body.row);
    savedChecks.set(body.orderKey,{storedSnapshot:body.snapshot,checkedRows:[...rows],savedAt:new Date().toISOString()});
  }
  return {ok:true,json:{storedSnapshot:savedChecks.get(body.orderKey)?.storedSnapshot || null,checkedRows:[...rows],savedAt:previous?.storedSnapshot===body.snapshot ? previous.savedAt : null}};
}};
});
await page.evaluate(()=>{
 const original=window.MedicationJourney.extractAngularContextFromPage;
 window.extractCalls=0;
 window.MedicationJourney.extractAngularContextFromPage=async()=>{
   window.extractCalls++;
   const context=await original();
   context._raw.dispensePanel.visitId=window.syntheticVisitId;
   return context;
 };
 const visiblePanel=document.querySelector('md-content');
 const hiddenPanel=visiblePanel.cloneNode(false);
 hiddenPanel.style.display='none';
 visiblePanel.before(hiddenPanel);
 visiblePanel.classList.remove('stickydiv');
 visiblePanel.firstElementChild.classList.remove('ng-isolate-scope','flex-initial');
 const heading=document.querySelector('h4');
 heading.textContent='Order Details (E2611210001)';
 const table=document.createElement('table');
 table.id='ordertable';
 const header=table.createTHead().insertRow();
 for(const label of ['Alerts','Code','Order Item','Medicine Details','Quantity','Status']){
   const th=document.createElement('th');
   th.textContent=label;
   header.append(th);
 }
 const body=table.createTBody();
 for(let i=0;i<5;i++){
   const row=body.insertRow();
   row.setAttribute('ng-repeat-start','item in vm.selecteddispense.patientorderitems');
   row.insertCell();
   const code=row.insertCell();code.id='showMonographcode'+i;code.textContent=i<3?'SAME-CODE':i===3?'011001':'NEW';
   const name=row.insertCell();name.id='showMonographname'+i;
   const label=document.createElement('span');
   label.textContent=i<3?'Synthetic medication':i===3?'Synthetic compounded A':'Synthetic new medicine';
   name.append(label);
   row.insertCell().textContent='Synthetic directions';
   row.insertCell().textContent='1';
   row.insertCell().textContent=i<3?'Allocated':i===3?'Partially Allocated':'Dispensed';
   if(i===2)row.classList.add('cancel-order');
 }
 heading.after(table);
});
await page.addScriptTag({path:source+'\\features\\home-med\\opd-labs.js'});
await page.addScriptTag({path:source+'\\features\\home-med\\content-opd-review.js'});
await page.waitForTimeout(350);
if(await page.locator('#bkn-opd-clinical').count() || await page.evaluate(()=>window.extractCalls))throw Error('Assistant started feature');
await page.evaluate(()=>document.getElementById('roleHeader').textContent='BANGKOK HOSPITAL KHON KAEN - Outpatient Pharmacy (Floor 1) - Pharmacist');
await page.waitForFunction(()=>document.querySelector('#bkn-opd-clinical .bkn-data')?.textContent.includes('Synthetic HPI'));
await page.evaluate(()=>{
 document.querySelector('patient-emr-banner').textContent='HN SYNTHETIC-A I48-26-000001';
});
await page.waitForFunction(()=>!document.querySelector('#bkn-opd-clinical, #bkn-opd-overlay'));
const callsBeforeIpd=await page.evaluate(()=>window.extractCalls);
await page.evaluate(()=>{
 window.syntheticVisitId='I48-26-000001';
 document.querySelector('patient-emr-banner').textContent='HN SYNTHETIC-IPD';
});
await page.waitForFunction(previous=>window.extractCalls>previous &&
 !document.querySelector('#bkn-opd-clinical, #bkn-opd-overlay'),callsBeforeIpd);
await page.evaluate(()=>{
 window.syntheticVisitId='O48-26-000001';
 document.querySelector('patient-emr-banner').textContent='HN SYNTHETIC-A';
});
await page.waitForFunction(()=>document.querySelector('#bkn-opd-clinical .bkn-data')?.textContent.includes('Synthetic HPI'));
const checks=page.locator('#ordertable .bkn-med-check');
if(await checks.count()!==2)throw Error('Expected two independent medication rows');
if(await page.locator('#ordertable td:nth-child(5) .bkn-med-check').count()!==2)throw Error('Checkboxes are outside the fifth column');
if(await checks.first().evaluate(box=>getComputedStyle(box.parentElement).whiteSpace)!=='nowrap')throw Error('Quantity and checkbox can wrap');
await checks.first().click();
await page.waitForFunction(()=>document.querySelector('.bkn-med-check')?.checked);
if(await checks.last().isChecked())throw Error('Duplicate code was checked together');
await checks.last().click();
await page.waitForFunction(()=>document.querySelectorAll('.bkn-med-check:checked').length===2);
if(await checks.first().evaluate(box=>getComputedStyle(box.closest('tr')).backgroundColor)!=='rgb(225, 245, 233)')throw Error('Checked medication row is missing green highlight');
await page.evaluate(()=>document.querySelector('#ordertable tbody tr').cells[5].textContent='Dispensed');
await page.waitForFunction(()=>document.querySelectorAll('.bkn-med-check:checked').length===1);
await page.evaluate(()=>document.querySelector('#ordertable tbody tr').cells[5].textContent='Allocated');
await page.waitForFunction(()=>document.querySelectorAll('.bkn-med-check:checked').length===2);
if(await page.locator('.bkn-med-check-status').isVisible())throw Error('Routine status line should be hidden');
await page.locator('.bkn-log-button').click();
const log=page.getByRole('dialog',{name:'Log · E2611210001'});
await log.getByText('Synthetic Pharmacist').first().waitFor();
if(await log.locator('tbody tr').count()!==2)throw Error('Log did not show both checked rows');
await page.keyboard.press('Escape');
await log.waitFor({state:'hidden'});
await page.locator('.bkn-retry').click();
await page.waitForFunction(()=>document.querySelectorAll('.bkn-med-check:checked').length===2);
await page.evaluate(()=>document.querySelector('#ordertable tbody tr').cells[4].textContent='2');
await page.waitForFunction(()=>document.querySelectorAll('.bkn-med-check:enabled:not(:checked)').length===2);
await checks.first().click();
const ccHpi = await page.locator('.bkn-columns > div').first().textContent();
if (!ccHpi.includes('Current CC/HPI') || !ccHpi.includes('Synthetic CC') || ccHpi.includes('Old CC')) throw Error('Incorrect current CC/HPI');
if(await page.locator('#bkn-opd-clinical .bkn-vital').count())throw Error('Duplicate vitals');
if(await page.locator('#bkn-opd-clinical').count()!==1)throw Error('Duplicate section');
if(!await page.evaluate(()=>document.querySelector('#bkn-opd-clinical').nextElementSibling.textContent==='Patient Tracking'))throw Error('Wrong placement');
await page.waitForSelector('#bkn-opd-clinical .bkn-lab-H');
if(!await page.evaluate(()=>document.querySelector('.bkn-data').nextElementSibling.matches('.bkn-labs')))throw Error('Wrong lab placement');
if(!await page.locator('.bkn-lab-content').textContent().then(s=>s.includes('Synthetic test')))throw Error('Missing lab result');
if(await page.locator('.bkn-labs h3').textContent()!=='Today Lab result')throw Error('Wrong lab heading');
if((await page.locator('.bkn-labs th').allTextContents()).join(',')!=='Test,Result,Unit')throw Error('Wrong table labels');
await page.evaluate(()=>{const grid=document.querySelector('.bkn-lab-panels');const panel=grid.firstElementChild;for(let i=0;i<7;i++)grid.append(panel.cloneNode(true));});
for(const [width,expected] of [[1800,4],[1000,3],[760,2],[480,1]]) {
 await page.setViewportSize({width,height:900});
 const columns=await page.locator('.bkn-lab-panels').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
 if(columns!==expected)throw Error('Lab columns: '+width+' expected '+expected+' got '+columns);
}
await page.setViewportSize({width:1400,height:900});
const initialFrame=await page.locator('#bkn-opd-overlay iframe').getAttribute('src');
await page.evaluate(()=>[...document.querySelectorAll('h4')].find(h=>h.textContent==='Patient Tracking').remove());
await page.waitForFunction(()=>document.querySelector('#bkn-opd-clinical')?.nextElementSibling?.textContent==='Other Orders');
if(await page.locator('#bkn-opd-overlay iframe').getAttribute('src')!==initialFrame)throw Error('Fallback restarted review');
await page.evaluate(()=>{const h=document.createElement('h4');h.textContent='Patient Tracking';document.querySelector('#bkn-opd-clinical').parentElement.append(h)});
await page.waitForFunction(()=>document.querySelector('#bkn-opd-clinical')?.nextElementSibling?.textContent==='Patient Tracking');
await page.evaluate(()=>[...document.querySelectorAll('h4')].filter(h=>['Other Orders','Patient Tracking'].includes(h.textContent)).forEach(h=>h.remove()));
await page.waitForFunction(()=>document.querySelector('#bkn-opd-clinical')?.parentElement.lastElementChild.id==='bkn-opd-clinical');
await page.evaluate(()=>document.querySelector('#ordertable').closest('md-content').style.marginLeft='550px');
await page.waitForFunction(()=>{
  const details=document.querySelector('#ordertable').closest('md-content');
  const width=Math.min(540,Math.floor(details.getBoundingClientRect().left)-24);
  return document.querySelector('#bkn-opd-overlay').style.getPropertyValue('--bkn-history-width')===width+'px';
});
const overlay=page.locator('#bkn-opd-overlay');
const history=page.frameLocator('#bkn-opd-overlay iframe');
const historicRows=history.locator('#histList .hist-med:visible');
const arrow=page.locator('#bkn-opd-arrow');
const medicine=page.locator('#showMonographname0 span').first();
await medicine.hover();
await arrow.waitFor();
if(await historicRows.count()!==2 || await history.locator('.hist-visit:visible').count()!==2)throw Error('History did not filter by medicine');
const firstMatch=historicRows.first();
const [matchRect, orderRect]=await Promise.all([firstMatch.boundingBox(),medicine.locator('..').boundingBox()]);
const [startX, endX, endY]=await arrow.evaluate(el=>{
  const style=getComputedStyle(el);
  const matrix=new DOMMatrix(style.transform);
  const width=parseFloat(style.width);
  const x=parseFloat(style.left),y=parseFloat(style.top);
  return [x,x+width*matrix.a,y+width*matrix.b];
});
if(Math.abs(startX-orderRect.x)>1 || Math.abs(endX-(matchRect.x+matchRect.width))>1 || endY<matchRect.y || endY>matchRect.y+matchRect.height)throw Error('Arrow does not point from the Arcus medicine to the newest history match');
await page.evaluate(()=>{
  document.body.insertAdjacentHTML('beforeend','<md-backdrop class="md-dialog-backdrop" style="position:fixed;inset:0;z-index:79"></md-backdrop><div class="md-dialog-container" style="position:fixed;left:30px;top:200px;z-index:80"><md-dialog role="dialog" aria-label="Reprint" class="md-transition-in"><button>Print</button></md-dialog></div>');
  const container=document.querySelector('.md-dialog-container');
  container.querySelector('button').onclick=()=>{container.dataset.printed='true'};
  document.addEventListener('keydown',event=>{if(event.key==='Escape')container.remove()},{once:true});
});
await overlay.waitFor({state:'hidden'});
await arrow.waitFor({state:'hidden'});
await page.getByRole('dialog',{name:'Reprint'}).getByRole('button',{name:'Print'}).click();
if(await page.locator('.md-dialog-container').getAttribute('data-printed')!=='true')throw Error('Reprint was obstructed');
await page.keyboard.press('Escape');
await page.locator('md-dialog[aria-label="Reprint"]').waitFor({state:'detached'});
if(await overlay.isVisible())throw Error('History appeared over the remaining dialog backdrop');
await page.locator('md-backdrop.md-dialog-backdrop').evaluate(el=>el.remove());
await overlay.waitFor({state:'visible'});
if(await overlay.locator('iframe').getAttribute('src')!==initialFrame)throw Error('Closing Reprint restarted history');

await history.locator('#histPanel').evaluate(async panel=>{
  panel.insertAdjacentHTML('beforeend','<button id="btnSendDispense">Send</button><span id="pharmNoteStatus"></span>');
  const button=document.getElementById('btnSendDispense');
  const status=document.getElementById('pharmNoteStatus');
  const calls=[];
  const replies=[];
  window.BKNData={serverFetch:(path,{body})=>{
    calls.push({path,...JSON.parse(body)});
    return new Promise(resolve=>replies.push(resolve));
  }};
  let disabledAtConfirmation=false;
  window.confirm=()=>{disabledAtConfirmation=button.disabled;return true};
  _context=window.syntheticReviewContext;
  _opdArcusOrderNumber='O111';
  _meds=[{drug:'Synthetic medicine',code:'TEST'}];
  bindSendDispense();
  button.click();
  button.dispatchEvent(new MouseEvent('click'));
  if(!button.disabled || calls.length!==1)throw Error('Send allowed a second request while pending');
  if(calls[0].arcusOrderNumber!=='E2611210001')throw Error('Send did not use the visible Order Details number');
  replies.shift()({status:409,json:{error:'duplicate'}});
  await Promise.resolve();
  if(!disabledAtConfirmation || calls.length!==2 || calls[1].force!==true)throw Error('Confirmed resend did not retain the send lock');
  if(calls[1].arcusOrderNumber!==calls[0].arcusOrderNumber)throw Error('Confirmed resend lost the order number');
  replies.shift()({status:503,json:{error:'Synthetic failure'}});
  await new Promise(resolve=>setTimeout(resolve,100));
  button.dispatchEvent(new MouseEvent('click'));
  if(!button.disabled || calls.length!==2 || !status.textContent.includes('Synthetic failure'))throw Error('Send cooldown ended after an error');
  await new Promise(resolve=>setTimeout(resolve,2500));
  if(button.disabled || button.textContent!=='Send')throw Error('Send stayed disabled after the cooldown');
  button.remove();
  status.remove();
});
await page.locator('#roleHeader').hover();
await arrow.waitFor({state:'hidden'});
await history.locator('#histList .hist-med[data-medcode="UNRELATED"]').click();
await page.locator('#showMonographname3').hover();
await arrow.waitFor();
if(await historicRows.count()!==1 || !(await historicRows.textContent()).includes('Synthetic compounded A'))throw Error('Shared drug code matched a different medicine');
await page.locator('#showMonographname4').hover();
await arrow.waitFor({state:'hidden'});
if(await historicRows.count()!==1 || !(await historicRows.textContent()).includes('Synthetic unrelated'))throw Error('Unmatched medicine did not restore the pin');
await page.locator('#bkn-opd-clinical button').first().click();
if(!await page.locator('#bkn-opd-overlay').isVisible())throw Error('Overlay not opened');
await page.keyboard.press('Escape');
if(await page.locator('#bkn-opd-overlay').isVisible())throw Error('Escape did not close');
const oldNonce=await page.locator('#bkn-opd-overlay iframe').getAttribute('src');
await page.evaluate(()=>{document.querySelector('patient-emr-banner').textContent='HN SYNTHETIC-B';document.querySelector('h4').textContent='Order Details (O2611210002)'});
await page.waitForFunction(old=>document.querySelector('#bkn-opd-overlay iframe')?.src!==old,oldNonce);
await page.waitForFunction(()=>document.querySelector('#bkn-opd-clinical .bkn-data')?.textContent.includes('Synthetic HPI'));
if(await checks.first().isChecked())throw Error('Manual check carried over to another order');
await page.evaluate(()=>{window.checkServerUnavailable=true;});
await page.locator('.bkn-retry').click();
await checks.first().click();
await page.waitForFunction(()=>document.querySelector('.bkn-med-check-status')?.textContent.includes('บันทึกการตรวจสอบไม่สำเร็จ'));
if(await checks.first().isChecked())throw Error('Failed save showed a confirmed check');
if(await page.locator('#bkn-opd-clinical .bkn-vital').count())throw Error('Duplicate vitals');
for(const role of ['Pharmacist Assistant','Nurse','']) {
 await page.evaluate(role=>document.getElementById('roleHeader').textContent=role ? 'BANGKOK HOSPITAL KHON KAEN - Outpatient Pharmacy (Floor 1) - '+role : '',role);
 await page.waitForFunction(()=>!document.querySelector('#bkn-opd-overlay')&&!document.querySelector('#bkn-opd-clinical'));
 const count=await page.evaluate(()=>window.extractCalls);
 await page.waitForTimeout(250);
 if(await page.evaluate(()=>window.extractCalls)!==count)throw Error('Blocked role started context extraction');
}
await page.evaluate(()=>document.getElementById('roleHeader').textContent='BANGKOK HOSPITAL KHON KAEN - Outpatient Pharmacy (Floor 1) - Pharmacist');
await page.waitForSelector('#bkn-opd-clinical');
await page.evaluate(()=>{
  window.syntheticDetails=document.querySelector('#bkn-opd-clinical').closest('md-content');
  window.syntheticDetails.remove();
});
await page.waitForFunction(()=>!document.querySelector('#bkn-opd-overlay')&&!document.querySelector('#bkn-opd-clinical'));
await page.evaluate(()=>document.body.append(window.syntheticDetails));
await page.waitForSelector('#bkn-opd-clinical');
await page.addScriptTag({path:source+'\\features\\automate\\content\\opd-dispensing-view.js'});
await page.evaluate(()=>{
  const sidebar=ArcusDispensingView.create({}).host;
  document.documentElement.append(sidebar);
  Object.assign(window.syntheticDetails.style,{position:'fixed',left:'610px',right:'12px',top:'125px',bottom:'16px',overflow:'auto',width:'auto',marginLeft:'0'});
  window.syntheticQueueOrder='';
  window.ArcusDispensingMode={isOpen:()=>sidebar.isConnected,reviewOrder:()=>window.syntheticQueueOrder};
  window.dispatchEvent(new Event('bkn-dispensing-mode-change'));
});
await page.waitForFunction(()=>!document.querySelector('#bkn-opd-clinical'));
await page.evaluate(()=>{
  window.syntheticQueueOrder='O2611210002';
  window.dispatchEvent(new Event('bkn-dispensing-mode-change'));
});
await page.waitForFunction(()=>document.querySelector('#bkn-opd-clinical .bkn-data')?.textContent.includes('Synthetic HPI') &&
  document.querySelector('#bkn-opd-clinical .bkn-lab-content')?.textContent.includes('Synthetic lab panel'));
await page.waitForFunction(()=>{
  const sidebar=document.querySelector('#bkn-dispensing-mode').getBoundingClientRect();
  const history=document.querySelector('#bkn-opd-overlay').getBoundingClientRect();
  return history.width>=220 && sidebar.right<history.left && history.right<window.syntheticDetails.getBoundingClientRect().left;
});
await page.evaluate(()=>{window.syntheticDetails.style.left='430px';});
await page.waitForFunction(()=>{
  const sidebar=document.querySelector('#bkn-dispensing-mode');
  const history=document.querySelector('#bkn-opd-overlay').getBoundingClientRect();
  return sidebar.hasAttribute('data-history-stacked') && sidebar.getBoundingClientRect().bottom<history.top;
});
await page.evaluate(()=>document.getElementById('bkn-dispensing-mode').remove());
await page.evaluate(()=>window.dispatchEvent(new Event('bkn-dispensing-mode-change')));
await page.waitForFunction(()=>!document.getElementById('bkn-opd-overlay').classList.contains('bkn-history-beside-queue'));
await page.evaluate(()=>{
  delete window.chrome.runtime.id;
  window.chrome.runtime.getURL=()=>{throw Error('Extension context invalidated.');};
  window.dispatchEvent(new Event('hashchange'));
});
await page.waitForFunction(()=>!document.querySelector('#bkn-opd-overlay')&&!document.querySelector('#bkn-opd-clinical'));
if(errors.length)throw Error(errors.join(';'));
return {passed:true, checks:['Pharmacist-only role gate','Assistant/other/missing role blocked','role-change cleanup','summary','today labs','English labels','responsive 4-column maximum','lab placement','Patient Tracking placement','Other Orders fallback','preferred anchor restored','history hover and arrow direction','Reprint priority and history restoration','send lock and cooldown through confirmed resend and error','shared-code disambiguation','unmatched medicine and pin restoration','single insertion','toggle/Escape','patient switch','panel close'], errors};
}
