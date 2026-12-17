"use strict";

(() => {
  const arcus = 'https://arcusair.bdms.co.th';
  const route = '#!/pharmacy/dispenseworkbench/pharmacy/dispense';
  const servers = new Set(['http://10.134.110.81:8765', 'http://10.134.110.182:8765']);
  const orderPattern = /^[OE][0-9]+$/;
  const queuePattern = /^OPDQ-(\d{4})(\d{2})(\d{2})-\d+$/;
  const summaryFields = ['id','hn','name','arcusOrderNumber','createdAt','resentAt','completedAt','status'];
  let busy = false;
  let callerOpening = null;

  function summarize(item) {
    return Object.fromEntries(summaryFields.filter(field => Object.hasOwn(item, field)).map(field => [field, item[field]]));
  }

  function source(sender) {
    if (!Number.isInteger(sender.tab?.id) || sender.frameId !== 0) return null;
    try { return new URL(sender.url); } catch { return null; }
  }

  function isWorkbench(url) {
    try {
      const target = new URL(url);
      return target.origin === arcus && target.hash.split('?')[0] === route;
    } catch {
      return false;
    }
  }

  async function openCallerWindow(parentWindowId) {
    // A top-level extension page can send the caller's session cookies using
    // its existing host permission. Nesting it under ArcusAir cannot.
    const url = chrome.runtime.getURL('src/features/automate/queue-caller-frame.html');
    const popups = await chrome.windows.getAll({populate:true, windowTypes:['popup']});
    const existing = popups.find(win => win.tabs?.some(tab => tab.url === url || tab.pendingUrl === url));
    if (existing) {
      await chrome.windows.update(existing.id, existing.state === 'minimized' ? {state:'normal', focused:true} : {focused:true});
    } else {
      const options = {url, type:'popup', width:380, height:440, focused:true};
      const parent = await chrome.windows.get(parentWindowId).catch(() => null);
      if (Number.isFinite(parent?.left) && Number.isFinite(parent?.top)) {
        options.left = parent.left + 16;
        options.top = parent.top + 95;
      }
      await chrome.windows.create(options);
    }
    return {ok:true};
  }


  async function request(url, options = {}) {
    const response = await fetch(url, {...options, cache:'no-store', redirect:'error', signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw Error(`Pharmacy server HTTP ${response.status}`);
    const value = await response.json();
    if (value.ok !== true) throw Error('Pharmacy server did not confirm the request');
    return value;
  }

  async function complete(origin, {caseId, orderNumber, revision, identity}) {
    const matched = queuePattern.exec(caseId);
    if (!matched) throw Error('Invalid queue case ID');
    if (busy) throw Error('Dispensing mode is already processing a case');
    busy = true;
    try {
      const day = matched.slice(1).join('-');
      const response = await request(`${origin}/api/opd-queue?from=${day}&to=${day}`);
      const matches = Array.isArray(response.queue) ? response.queue.filter(c => c.id === caseId) : [];
      if (matches.length !== 1) throw Error('Queue case could not be identified');
      const item = matches[0];
      if (!orderPattern.test(orderNumber || '') || item.arcusOrderNumber !== orderNumber ||
          (item.resentAt || item.createdAt || '') !== revision) {
        throw Error('The queue order changed or is unmapped. Refresh the queue and review the case');
      }
      const hn = value => String(value || '').replace(/[\s-]/g, '').toUpperCase();
      if (!identity?.patientuid || !identity.patientvisituid || !identity.hn ||
          identity.patientuid !== item.patientuid || identity.patientvisituid !== item.patientvisituid || hn(identity.hn) !== hn(item.hn)) {
        throw Error('Queue and ArcusAir patient or visit identifiers differ');
      }
      const pharmacist = typeof identity.pharmacist === 'string' ? identity.pharmacist.trim().slice(0,160) : '';
      if (!pharmacist) throw Error('ArcusAir did not identify the signed-in pharmacist');
      if (item.status === 'completed') return {ok:true, case:item};
      try {
        return await request(`${origin}/api/opd-queue/${encodeURIComponent(caseId)}`, {
          method:'PUT', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'complete', user:pharmacist}),
        });
      } catch {
        throw Error('ArcusAir shows Dispensed. Retry saving the queue record');
      }
    } finally {
      busy = false;
    }
  }

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (!['OPD_DISPENSING_LIST', 'OPD_DISPENSING_COMPLETE', 'OPD_QUEUE_CALLER_OPEN'].includes(message?.type)) return false;
    // Chrome's sender document URL retains its initial hash during ArcusAir navigation.
    if (source(sender)?.origin !== arcus || !isWorkbench(sender.tab.url)) {
      respond({error:'Open the ArcusAir dispensing workbench'});
      return false;
    }
    if (message.type === 'OPD_QUEUE_CALLER_OPEN') {
      if (!callerOpening) callerOpening = openCallerWindow(sender.tab.windowId).finally(() => { callerOpening = null; });
      callerOpening.then(respond, error => respond({error:error.message}));
      return true;
    }
    if (!servers.has(message.server)) {
      respond({error:'The configured pharmacy server is unavailable for Dispensing mode'});
      return false;
    }
    let operation;
    if (message.type === 'OPD_DISPENSING_COMPLETE') {
      operation = complete(message.server, message)
        .then(result => result.case ? {...result, case:summarize(result.case)} : result);
    } else {
      const day = /^\d{4}-\d{2}-\d{2}$/;
      if (!day.test(message.from || '') || !day.test(message.to || '') || message.from > message.to) {
        respond({error:'Select a valid queue date range'});
        return false;
      }
      const query = new URLSearchParams({from:message.from, to:message.to, view:'summary'});
      operation = request(`${message.server}/api/opd-queue?${query}`).then(result => {
        if (!Array.isArray(result.queue)) throw Error('Pharmacy server did not return the queue');
        return {ok:true, queue:result.queue.map(summarize)};
      });
    }
    operation.then(result => respond(result || {ok:true}), error => respond({error:error.message}));
    return true;
  });
})();
