"use strict";
(() => {
  const KEY='mobile.auto.outbox', ALARM='bkn-mobile-auto-retry';
  const BASE='http://10.134.110.81:8765/api/mobile-preparation/auto';
  let queue=Promise.resolve();
  const serial=fn=>{const work=queue.then(fn);queue=work.catch(()=>{});return work;};
  function allowed(sender) {
    try {return Number.isInteger(sender.tab?.id) && (sender.frameId??0)===0 && new URL(sender.tab.url).origin==='https://arcusair.bdms.co.th';}
    catch {return false;}
  }
  async function request(path,body) {
    const response=await fetch(BASE+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000),redirect:'error',cache:'no-store'});
    const result=await response.json();
    if(!response.ok) throw Error(result.error || 'Pharmacy server HTTP '+response.status);
    return result;
  }
  async function send(event) {
    const result=await request('',event);
    await serial(async()=>{
      const stored=(await chrome.storage.local.get(KEY))[KEY] || {};
      delete stored[event.eventId];await chrome.storage.local.set({[KEY]:stored});
    });
    return result;
  }
  chrome.runtime.onMessage.addListener((message,sender,respond)=>{
    if(!['paperlessAutoPublish','paperlessAutoStatus'].includes(message?.type)) return false;
    if(!allowed(sender)) {respond({ok:false,error:'Only the current ArcusAir checker can publish'});return false;}
    (async()=>{
      if(message.type==='paperlessAutoStatus') {
        if(!/^evt_[a-f0-9]{32}$/.test(message.eventId || '')) throw Error('Invalid event identity');
        return request('/'+message.eventId);
      }
      const event=message.event;
      if(!event || !/^evt_[a-f0-9]{32}$/.test(event.eventId || '') || event.sourceEvent!=='first_check_allocate_clicked' ||
        Object.keys(event).some(key=>!['eventId','sourceEvent','sourceCapturedAt','orderNumber','medicineRows'].includes(key)) ||
        !Number.isFinite(Date.parse(event.sourceCapturedAt)) || !/^[IOE][A-Za-z0-9._/-]{1,159}$/.test(event.orderNumber || '') ||
        !Array.isArray(event.medicineRows) || !event.medicineRows.length || event.medicineRows.length>200 ||
        event.medicineRows.some(row=>!row || Object.keys(row).some(key=>!['rowId','code','sourceChecked'].includes(key)) ||
          typeof row.code!=='string' || !row.code || row.code.length>80 || typeof row.rowId!=='string' || row.sourceChecked!==false) ||
        new TextEncoder().encode(JSON.stringify(event)).length>65536) throw Error('Invalid minimal allocation snapshot');
      await serial(async()=>{
        const stored=(await chrome.storage.local.get(KEY))[KEY] || {};
        if(!stored[event.eventId] && Object.keys(stored).length>=100) throw Error('Mobile outbox is full. Review queued events at the workstation.');
        if(stored[event.eventId] && JSON.stringify(stored[event.eventId])!==JSON.stringify(event)) throw Error('Conflicting event identity');
        stored[event.eventId]=event;await chrome.storage.local.set({[KEY]:stored});
      });
      try {return await send(event);}
      catch(error) {throw Error('Saved in browser outbox; automatic retries last at most five minutes. If not published, review the current order again. '+error.message);}
    })().then(result=>respond({ok:true,...result}),error=>respond({ok:false,error:error.message}));
    return true;
  });
  async function retry() {
    const stored=(await chrome.storage.local.get(KEY))[KEY] || {};
    for(const event of Object.values(stored)) {
      // Never refresh capture time or silently publish an old allocation snapshot.
      if(Date.now()-Date.parse(event.sourceCapturedAt)>300000) continue;
      try {await send(event);} catch {}
    }
  }
  chrome.alarms.create(ALARM,{periodInMinutes:1});
  chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name===ALARM) void retry();});
})();
