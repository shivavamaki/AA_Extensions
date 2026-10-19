/* Explicit, sequential, read-only scan followed by selected queue imports. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const node = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
  let busy = false, stopped = false, context, found = [], scanDay;
  const today = () => new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Bangkok'}).format(new Date());
  async function request(patient, extra = {}) {
    const ids = context.visits[patient.visitNo];
    const r = await BKNData.serverFetch('/api/iv-worklist/scan-patient', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({ctx:{...context.ctx,...ids},patient,...extra})});
    if (!r.ok) throw Error(r.json?.error || r.error || 'Server error ' + r.status);
    return r.json;
  }
  function setBusy(value) {
    busy = value; $('ivw-scan-run').disabled = value; $('ivw-scan-full').disabled = value; $('ivw-scan-select-all').disabled = value; $('ivw-scan-select-none').disabled = value; $('ivw-scan-atb').disabled = value;
    $('ivw-scan-stop').hidden = !value; $('ivw-scan-stop').disabled = false;
    $('ivw-scan-apply').disabled = value || !found.some(x => x.checkbox?.checked);
  }
  function addRow(patient, order, error) {
    const tr = node('tr'), checkCell = node('td');
    const check = node('input'); check.type='checkbox'; check.disabled = !!error || !!order?.reason;
    // Nothing is selected automatically: the pharmacist reviews all dose times.
    check.addEventListener('change', () => { $('ivw-scan-apply').disabled = busy || !found.some(x => x.checkbox?.checked); });
    checkCell.append(check); tr.append(checkCell);
    for (const value of [patient.room, patient.name + '\n' + patient.hn + '\n' + patient.visitNo,
      order ? order.name + '\n' + order.dose : 'Scan incomplete', order?.frequency || '—',
      order?.slots?.join(', ') || '—', error || order?.reason || order?.queueStatus || 'New']) {
      tr.append(node('td',value));
    }
    if (error || order?.reason) tr.className='ivw-scan-warning';
    $('ivw-scan-rows').append(tr);
    if (order) found.push({patient,order,checkbox:check});
  }
  async function scan(force = false) {
    if (busy) return;
    stopped=false; found=[]; $('ivw-scan-rows').replaceChildren(); setBusy(true); scanDay=today();
    const status=$('ivw-scan-status');
    try {
      status.textContent='Reading ArcusAir session…';
      context=await chrome.runtime.sendMessage({type:'IV_ATB_SCAN_CONTEXT'});
      if (!context?.ok) throw Error(context?.error || 'ArcusAir session unavailable');
      const patients=[];
      const seen=new Set();
      let finished=false;
      for(let page=1;page<=100;page++) {
        if(stopped) {status.textContent='Scan stopped while loading patients. No order requests or queue changes made.';return;}
        status.textContent='Loading current IPD patients from Bed Board API · page '+page+'…';
        const r=await BKNData.serverFetch('/api/iv-worklist/scan-roster',{
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ctx:context.ctx,page})});
        if(!r.ok)throw Error(r.json?.error||r.error||'Could not load current IPD patients');
        let added=0;
        for(const patient of r.json.patients) {
          if(seen.has(patient.patientvisituid))continue;
          seen.add(patient.patientvisituid);patients.push(patient);added++;
        }
        if(!r.json.hasMore){finished=true;break;}
        if(!added)throw Error('Bed Board repeated a page. Patient coverage is incomplete; no orders scanned.');
      }
      if(!finished)throw Error('Patient list page limit reached. Scan stopped with incomplete coverage.');
      if(!patients.length)throw Error('Bed Board API returned no current patients. No queue changes made.');
      const unique=patients;
      context.visits=Object.fromEntries(patients.map(p=>[p.visitNo,{patientuid:p.patientuid,patientvisituid:p.patientvisituid}]));
      let done=0, scanned=0, failed=0, reused=0;
      for (const row of unique) {
        if (stopped || today()!==scanDay) { stopped=true; break; }
        const patient=row;
        status.textContent='Scanning '+(done+1)+' / '+unique.length+' patients · Room '+(patient.room||'—');
        const ids=context.visits[patient.visitNo];
        if (!ids?.patientuid || !ids?.patientvisituid) {
          failed++;addRow(patient,null,'Patient/visit IDs could not be resolved. No order request was sent.');
        } else {
          try { const result=await request(patient,{force}); scanned++; if(result.cached)reused++; for (const order of result.orders) addRow(patient,{...order,queueStatus:(result.cached ? 'Saved scan · ' : '')+(order.queueStatus||'New')}); }
          catch(error) { failed++;addRow(patient,null,error.message); }
        }
        done++;
      }
      status.textContent=(stopped?'Scan stopped. ':'Scan finished. ')+scanned+' / '+unique.length+' patients scanned successfully · '+reused+' saved results reused · '+(scanned-reused)+' patients fetched · '+(scanned ? found.length+' active IV antibiotic orders found in scanned patients' : 'No order results available')+' · '+failed+' patients could not be scanned'+(done<unique.length ? ' · '+(unique.length-done)+' not attempted' : '')+'. '+(scanned<unique.length ? 'Coverage is incomplete. ' : '')+'No queue changes made.';
    } catch(error) { status.textContent=error.message; }
    finally { setBusy(false); }
  }
  async function apply() {
    if (busy || today()!==scanDay) { $('ivw-scan-status').textContent='Run a fresh scan for today before importing.'; return; }
    const selected=found.filter(x=>x.checkbox.checked && !x.checkbox.disabled);
    const user=$('ivw-prep-by').value.trim();
    if (!user) { $('ivw-scan-status').textContent='Enter Prepared by before adding orders.'; $('ivw-prep-by').focus(); return; }
    if (!selected.length) return;
    stopped=false;setBusy(true);
    let doses=0,failed=0,skipped=0;
    const groups=new Map();for(const item of selected){const key=item.patient.visitNo;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}
    try {
      for (const items of groups.values()) {
        if (stopped || today()!==scanDay) break;
        $('ivw-scan-status').textContent='Rechecking current orders and importing room '+items[0].patient.room+'…';
        try {
          const result=await request(items[0].patient,{apply:true,user,selected:items.map(x=>x.order.orderItemId),date:scanDay});
          doses+=result.importedDoses;skipped+=result.skipped;
          for(const item of items){item.checkbox.checked=false;item.checkbox.disabled=true;item.checkbox.closest('tr').lastChild.textContent='Rechecked · '+result.importedDoses+' doses processed for this patient';}
        } catch(error) { failed++; for(const item of items)item.checkbox.closest('tr').lastChild.textContent=error.message; }
      }
      $('ivw-scan-status').textContent=doses+' doses added/updated · '+skipped+' ambiguous or terminal doses skipped · '+failed+' patients failed.'+(stopped?' Import stopped; completed imports were kept.':'')+' Prepared bags and unrelated queue entries were preserved.';
      $('ivw-refresh')?.click();
    } finally {setBusy(false);}
  }
  document.addEventListener('DOMContentLoaded',()=>{
    const overlay=node('div',null,'ivw-scan-overlay');overlay.id='ivw-scan-modal';overlay.hidden=true;
    const panel=node('section',null,'ivw-scan-panel');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','ivw-scan-title');
    const header=node('header');const title=node('h2','Scan All IV ATB');title.id='ivw-scan-title';const close=node('button','✕','ivw-btn');close.setAttribute('aria-label','Close scan review');header.append(title,close);
    const help=node('p','Loads current IPD patients directly from the Bed Board API, then reads active Continuous Orders one patient at a time. Select all includes every eligible medicine for each patient. Successful scans are saved on the server for today; Scan new cases reuses them. Refresh all checks changes to existing patients. Selected orders are rechecked before import. Missing presets and unscheduled orders require review.');
    const status=node('p','Ready to scan.','ivw-scan-status');status.id='ivw-scan-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const toolbar=node('div',null,'ivw-scan-toolbar');
    for(const [id,text] of [['ivw-scan-run','Scan new cases'],['ivw-scan-full','Refresh all'],['ivw-scan-stop','Stop'],['ivw-scan-select-all','Select all'],['ivw-scan-select-none','Clear selection'],['ivw-scan-apply','Add / Update selected']]){const b=node('button',text,'ivw-btn');b.id=id;toolbar.append(b);}
    const wrap=node('div',null,'ivw-scan-table-wrap'),table=node('table'),thead=node('thead'),heading=node('tr');
    for(const text of ['Select','Room','Patient / HN / Admission','IV antibiotic / Dose','Frequency','Today’s admin times','Queue / Review'])heading.append(node('th',text));
    thead.append(heading);const tbody=node('tbody');tbody.id='ivw-scan-rows';table.append(thead,tbody);wrap.append(table);panel.append(header,help,toolbar,status,wrap);overlay.append(panel);document.body.append(overlay);
    function hide(){if(busy){stopped=true;$('ivw-scan-status').textContent='Stopping after the current patient…';return;}overlay.hidden=true;$('ivw-scan-atb').focus();}
    close.addEventListener('click',hide);document.addEventListener('keydown',e=>{if(!overlay.hidden&&e.key==='Escape'){e.stopImmediatePropagation();hide();}if(!overlay.hidden&&e.key==='Tab'){const controls=[...panel.querySelectorAll('button:not(:disabled),input:not(:disabled)')].filter(n=>!n.hidden);const first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}},true);
    $('ivw-scan-atb').addEventListener('click',()=>{overlay.hidden=false;close.focus();if(!found.length)void scan();});
    $('ivw-scan-run').addEventListener('click',()=>scan(false));$('ivw-scan-full').addEventListener('click',()=>scan(true));
    function selectAll(value){for(const item of found){if(!item.checkbox.disabled)item.checkbox.checked=value;}$('ivw-scan-apply').disabled=busy||!found.some(x=>x.checkbox.checked&&!x.checkbox.disabled);}
    $('ivw-scan-select-all').addEventListener('click',()=>selectAll(true));$('ivw-scan-select-none').addEventListener('click',()=>selectAll(false));$('ivw-scan-stop').addEventListener('click',()=>{stopped=true;$('ivw-scan-stop').disabled=true;});$('ivw-scan-apply').addEventListener('click',apply);setBusy(false);
  });
})();
