/* Read-only ArcusAir checks for admissions already in today's IV queue. */
(function () {
  'use strict';
  let busy=false;
  const $=id=>document.getElementById(id);
  const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
  async function post(route,body) {
    const result=await window.BKNData.serverFetch('/api/iv-worklist/'+route,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(!result.ok)throw Error(result.json?.error||result.error||'HTTP '+result.status);
    return result.json;
  }
  async function check() {
    if(busy||document.hidden)return;
    const rows=window.IVQueueMonitor?.rows().filter(row=>!row.removedAt&&!['cancelled','returned'].includes(row.status))||[];
    const status=$('ivw-arcus-monitor-status');
    if(!rows.length){status.textContent='No active queued admissions to check.';return;}
    busy=true;$('ivw-check-arcus').disabled=true;
    const date=day();let checked=0,failed=0,created=0;
    try {
      status.textContent='Checking current ArcusAir orders…';
      const capabilities=await window.BKNData.serverFetch('/api/iv-worklist/capabilities');
      if(!capabilities.ok||!capabilities.json?.orderMonitoring)throw Error('Restart the Python pharmacy server to activate IV order checking');
      const context=await chrome.runtime.sendMessage({type:'IV_ATB_SCAN_CONTEXT'});
      if(!context?.ok)throw Error(context?.error||'Open a signed-in ArcusAir tab to check order changes');
      const patients=[];const seen=new Set();let complete=false;
      for(let page=1;page<=100;page++) {
        if(day()!==date)throw Error('Date changed; checking will restart for today');
        const roster=await post('scan-roster',{ctx:context.ctx,page});
        if(!Array.isArray(roster.patients))throw Error('Invalid patient roster; changes were not checked');
        let added=0;
        for(const patient of roster.patients)if(!seen.has(patient.patientvisituid)){seen.add(patient.patientvisituid);patients.push(patient);added++;}
        if(!roster.hasMore){complete=true;break;}
        if(!added)throw Error('Incomplete patient roster; changes were not checked');
      }
      if(!complete)throw Error('Patient roster page limit reached');
      const groups=new Map();
      for(const row of rows){const key=row.patientvisituid||row.visitNo;if(key&&!groups.has(key))groups.set(key,row);}
      for(const row of groups.values()) {
        if(day()!==date)throw Error('Date changed during order check');
        const matches=patients.filter(patient=>(row.patientvisituid&&row.patientvisituid===patient.patientvisituid)||
          (row.visitNo&&row.visitNo===patient.visitNo&&row.hn===patient.hn));
        if(matches.length>1){failed++;continue;}
        const patient=matches[0] || {...row,rosterMissing:true};
        if(!/^[a-f0-9]{24}$/i.test(patient.patientuid||'')||!/^[a-f0-9]{24}$/i.test(patient.patientvisituid||'')||!patient.visitNo){failed++;continue;}
        try {
          const result=await post('scan-patient',{ctx:{...context.ctx,patientuid:patient.patientuid,patientvisituid:patient.patientvisituid},patient,monitor:true,force:true});
          checked++;created+=result.alerts||0;
          status.textContent='Checking ArcusAir · '+checked+'/'+groups.size+' admissions · '+created+' new alerts';
          if (result.alerts) await window.IVQueueMonitor.refresh();
        }catch(error){failed++;}
      }
      if(!groups.size)failed=rows.length;
      status.textContent='ArcusAir checked '+checked+' admissions · '+created+' new alerts · '+failed+' not checked · '+
        new Date().toLocaleTimeString('en-GB',{timeZone:'Asia/Bangkok'})+(failed?' · Coverage incomplete; retry with a current ArcusAir session.':'');
      await window.IVQueueMonitor.refresh();
    }catch(error){status.textContent='ArcusAir changes not fully checked: '+error.message;}
    finally{busy=false;$('ivw-check-arcus').disabled=false;}
  }
  window.IVOrderMonitor={check};
  document.addEventListener('DOMContentLoaded',()=>{
    $('ivw-check-arcus').addEventListener('click',()=>void check());
    setTimeout(()=>void check(),2500);
    setInterval(()=>void check(),120000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void check();});
  });
})();
