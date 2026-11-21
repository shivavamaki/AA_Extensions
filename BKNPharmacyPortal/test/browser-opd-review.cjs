async (page) => {
await page.goto('about:blank');
const errors=[]; page.on('pageerror', e=>errors.push(e.message));
await page.route('https://arcusair.bdms.co.th/**', r=>r.fulfill({contentType:'text/html',body:`<html><body><div id="roleHeader" layout="column" show-gt-sm class="font-size-14-imp ng-binding">BANGKOK HOSPITAL KHON KAEN - Outpatient Pharmacy (Floor 1) - Assistant</div><md-content ng-if="vm.showdetailspanel" class="stickydiv" style="display:block"><div class="ng-isolate-scope flex-initial"><patient-emr-banner>HN SYNTHETIC-A</patient-emr-banner><h4>Order Details (SYNTHETIC-A)</h4><h4 ng-if="vm.otherorders.length &gt; 0">Other Orders</h4><h4>Patient Tracking</h4></div></md-content></body></html>`}));
await page.route('https://extension.test/**', r=>r.fulfill({contentType:'text/html',body:`<html><body><p>Synthetic review</p><script>
const nonce=new URLSearchParams(location.hash.slice(1)).get('opdEmbed');
parent.postMessage({type:'BKN_OPD_READY',nonce},'https://arcusair.bdms.co.th');
addEventListener('message',e=>{if(e.data.type==='BKN_OPD_CONTEXT')parent.postMessage({type:'BKN_OPD_SUMMARY',nonce,data:{vitals:[{key:'WT',value:'60',unit:'kg'}],currentCcHpi:[{at:new Date().toISOString(),department:'Synthetic clinic',complaints:['Synthetic CC'],hpi:'Synthetic HPI'},{at:'2000-01-01T00:00:00Z',complaints:['Old CC'],hpi:''}],visits:[{isCurrent:true,department:'Synthetic clinic',complaint:'Example complaint'}]}},'https://arcusair.bdms.co.th')});
</script></body></html>`}));
await page.goto('https://arcusair.bdms.co.th/#!/pharmacy/dispenseworkbench/pharmacy/dispense');
await page.evaluate(()=>{
window.chrome={runtime:{getURL:()=> 'https://extension.test/frame',sendMessage:(message,reply)=>reply({ok:true,json:message.url.includes('getallorderitem')?{orderitems:[{patientorderitems:{_id:'c'.repeat(24)}}]}:{labresult:[{_id:'synthetic-lab',patientuid:'a'.repeat(24),patientvisituid:'b'.repeat(24),resultdate:new Date().toISOString(),orderitemuid:{name:'Synthetic lab panel'},resultvalues:[{name:'Synthetic test',resultvalue:'12',HLN:'H',uomuid:{valuedescription:'units'}}]}]}})}};
window.MedicationJourney={extractAngularContextFromPage:async()=>({_raw:{dispensePanel:{patientuid:'a'.repeat(24),patientvisituid:'b'.repeat(24),hn:'SYNTHETIC'},arcusHdrs:{'incus-token':'synthetic'}}})};
});
await page.evaluate(()=>{
 const original=window.MedicationJourney.extractAngularContextFromPage;
 window.extractCalls=0;
 window.MedicationJourney.extractAngularContextFromPage=async()=>{window.extractCalls++;return original();};
});
await page.addScriptTag({path:"\\\\10.134.10.70\\Pharmacy\\EXT\\BKNPharmacyPortal\\src\\features\\home-med\\opd-labs.js"});
await page.addScriptTag({path:"\\\\10.134.10.70\\Pharmacy\\EXT\\BKNPharmacyPortal\\src\\features\\home-med\\content-opd-review.js"});
await page.waitForTimeout(350);
if(await page.locator('#bkn-opd-clinical').count() || await page.evaluate(()=>window.extractCalls))throw Error('Assistant started feature');
await page.evaluate(()=>document.getElementById('roleHeader').textContent='BANGKOK HOSPITAL KHON KAEN - Outpatient Pharmacy (Floor 1) - Pharmacist');
await page.waitForFunction(()=>document.querySelector('#bkn-opd-clinical .bkn-data')?.textContent.includes('Synthetic HPI'));
const ccHpi = await page.locator('.bkn-columns > div').first().textContent();
if (!ccHpi.includes('Current CC/HPI') || !ccHpi.includes('Synthetic CC') || ccHpi.includes('Old CC')) throw Error('Incorrect current CC/HPI');
if(await page.locator('#bkn-opd-clinical .bkn-vital').count())throw Error('Duplicate vitals');
if(await page.locator('#bkn-opd-clinical').count()!==1)throw Error('Duplicate section');
if(!await page.evaluate(()=>document.querySelector('#bkn-opd-clinical').nextElementSibling.textContent==='Other Orders'))throw Error('Wrong placement');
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
await page.screenshot({path:"\\\\10.134.10.70\\Pharmacy\\EXT\\reports\\opd-labs-synthetic.png",fullPage:true});
const initialFrame=await page.locator('#bkn-opd-overlay iframe').getAttribute('src');
await page.evaluate(()=>[...document.querySelectorAll('h4')].find(h=>h.textContent==='Other Orders').remove());
await page.waitForFunction(()=>document.querySelector('#bkn-opd-clinical')?.nextElementSibling?.textContent==='Patient Tracking');
if(await page.locator('#bkn-opd-overlay iframe').getAttribute('src')!==initialFrame)throw Error('Fallback restarted review');
await page.evaluate(()=>{const h=document.createElement('h4');h.textContent='Other Orders';document.querySelector('#bkn-opd-clinical').before(h)});
await page.waitForFunction(()=>document.querySelector('#bkn-opd-clinical')?.nextElementSibling?.textContent==='Other Orders');
await page.locator('#bkn-opd-clinical button').first().click();
if(!await page.locator('#bkn-opd-overlay').isVisible())throw Error('Overlay not opened');
await page.keyboard.press('Escape');
if(await page.locator('#bkn-opd-overlay').isVisible())throw Error('Escape did not close');
const oldNonce=await page.locator('#bkn-opd-overlay iframe').getAttribute('src');
await page.evaluate(()=>{document.querySelector('patient-emr-banner').textContent='HN SYNTHETIC-B';document.querySelector('h4').textContent='Order Details (SYNTHETIC-B)'});
await page.waitForFunction(old=>document.querySelector('#bkn-opd-overlay iframe')?.src!==old,oldNonce);
await page.waitForFunction(()=>document.querySelector('#bkn-opd-clinical .bkn-data')?.textContent.includes('Synthetic HPI'));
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
await page.evaluate(()=>document.querySelector('md-content').remove());
await page.waitForFunction(()=>!document.querySelector('#bkn-opd-overlay')&&!document.querySelector('#bkn-opd-clinical'));
if(errors.length)throw Error(errors.join(';'));
return {passed:true, checks:['Pharmacist-only role gate','Assistant/other/missing role blocked','role-change cleanup','summary','today labs','English labels','responsive 4-column maximum','lab placement','placement','Patient Tracking fallback','preferred anchor restored','single insertion','toggle/Escape','patient switch','panel close'], errors};
}
