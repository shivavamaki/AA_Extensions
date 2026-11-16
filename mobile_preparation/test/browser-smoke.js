// Run through playwright-cli run-code --filename test/browser-smoke.js against wrangler dev on port 8789.
async (page) => {
  await page.addInitScript(() => { window.confirm = () => true; });
  let approved=false, submissions=[];
  const packageId='pkg_'+'a'.repeat(32);
  await page.route('**/mobile/**', async route=>{
    const path=new URL(route.request().url()).pathname;
    let status=200, result={};
    if(path==='/mobile/session') { status=approved?200:401; result=approved?{staffId:'synthetic-staff',expiresAt:Date.now()+3600000}:{error:'Pair first'}; }
    else if(path==='/mobile/pairings') result={code:'ABCDEF123456',pollToken:'a'.repeat(64),expiresAt:Date.now()+600000};
    else if(path==='/mobile/pairings/status') {approved=true;result={state:'paired',staffId:'synthetic-staff'};}
    else if(path==='/mobile/order-lookup') result={package:{packageId,revision:1,orderNumber:'I-MOBILE-TEST-001',sourceCapturedAt:new Date().toISOString(),validUntil:new Date(Date.now()+3600000).toISOString(),medicineRows:[{rowId:'1',code:'TEST-001',sourceChecked:false},{rowId:'2',code:'TEST-001',sourceChecked:true}]}};
    else if(path.endsWith('/submissions')) {const input=route.request().postDataJSON();submissions.push(input);status=submissions.length===1?503:200;result=status===503?{error:'Synthetic interrupted response'}:{submissionId:input.submissionId,state:'pending_internal_review'};}
    else {status=404;result={error:'Unexpected test route'};}
    await route.fulfill({status,contentType:'application/json',body:JSON.stringify(result)});
  });
  await page.goto('http://127.0.0.1:8789');
  await page.getByRole('button',{name:'Register this phone'}).click();
  if(await page.locator('#pair-code').innerText()!=='ABCDEF123456') throw Error('Pairing code missing');
  await page.getByRole('button',{name:'Check approval'}).click();
  await page.getByText('Camera unavailable?').click();
  await page.locator('#order-input').fill('I-MOBILE-TEST-001');
  await page.getByRole('button',{name:'Open',exact:true}).click();
  await page.locator('#order-card').waitFor({state:'visible'});
  if(await page.locator('#medicines li').count()!==2) throw Error('Repeated medicine codes lost');
  for(const width of [320,390,768]) {
    await page.setViewportSize({width,height:844});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
    if(overflow) throw Error('Horizontal overflow at '+width);
  }
  await page.locator('#submit').click();
  await page.getByText(/Synthetic interrupted response/).waitFor();
  if(!await page.locator('#scan').isDisabled()) throw Error('Pending submission did not lock scanning');
  await page.reload();
  await page.getByText('An earlier submission has no confirmed response. Retry to check it.').waitFor();
  await page.locator('#submit').click();
  await page.getByText('Submitted for internal review. This does not confirm saving to the pharmacy server.').waitFor();
  if(submissions.length!==2||submissions[0].submissionId!==submissions[1].submissionId) throw Error('Retry did not preserve submission identity');
  if(await page.locator('#scan').isDisabled()) throw Error('Scan remained locked after confirmation');
  return 'PASS: pairing UI, duplicate code rows, 320/390/768 layouts, interrupted submission, reload, same-ID retry';
}
