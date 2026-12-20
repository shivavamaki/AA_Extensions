"use strict";
(() => {
  let context, session, receive, messageType;
  const resumeId = new URLSearchParams(location.search).get('report');
  const handoff = new URLSearchParams(location.hash.slice(1)).get('handoff');
  if (handoff) { const clean = new URL(location.href); clean.hash = ''; history.replaceState(null, '', clean); }
  let saves = Promise.resolve();
  let failedSave = false;
  let beginReport = null;
  let initialReady = Promise.resolve();
  const status = document.createElement('div');
  status.setAttribute('role','status');
  function say(text) { status.textContent = text; }
  const debugLines = [];
  function debug(stage, fields={}) {
    const entry = {at:new Date().toISOString(), stage, ...fields};
    debugLines.push(entry);
    if (debugLines.length > 100) debugLines.shift();
    console.info('[HM debug]', entry);
  }
  window.HMDebug = {logs:debugLines, export:()=>JSON.stringify(debugLines,null,2)};
  debug('page.loaded', {version:'hm-session-3', hasOpener:!!window.opener, hasHandoff:!!handoff, hasSavedReport:!!resumeId});

  async function api(path, opts={}) {
    const route=path.replace(/\/[a-f0-9]{32}(?=\/|$)/g,'/:report');
    const started=Date.now();
    debug('request.start',{route,method:opts.method||'GET'});
    const r=await fetch(path,{...opts,headers:{'Content-Type':'application/json',...opts.headers},cache:'no-store',signal:opts.signal || AbortSignal.timeout(20000)});
    debug('request.response',{route,status:r.status,elapsedMs:Date.now()-started});
    const data=await r.json();
    if(!r.ok) throw new Error(data.error || 'Request failed');
    return data;
  }
  async function waitReady(doc) {
    session=doc;
    debug("report.state",{state:session.status});
    const startedAt = Date.now();
    const budgetMs = session.request?.reportType === 'home-med-opd' ? 180000 : 45000;
    while (session.status === 'building' && Date.now() - startedAt < budgetMs) {
      const seconds = Math.floor((Date.now() - startedAt) / 1000);
      say(`Loading medications from ArcusAir… ${seconds}s.`);
      await new Promise(r=>setTimeout(r,1000));
      session=await api('/api/report-sessions/'+session.id, {
        signal: AbortSignal.timeout(Math.max(1, Math.min(20000, budgetMs - (Date.now() - startedAt)))),
      });
    }
    debug('report.completed',{state:session.status,medicationCount:Array.isArray(session.source?.meds)?session.source.meds.length:null});
    if(session.status!=='ready') throw new Error(session.error || 'Report is still building; reopen the pilot to retry');
    window.__HM_HOSTED_DEBUG__={status:session.status,revision:session.revision,reportType:session.request.reportType};
    return session.source;
  }
  function linkSession(doc) {
    const url=new URL(location.href);
    url.searchParams.set('report',doc.id);
    history.replaceState(null,'',url);
    return waitReady(doc);
  }
  window.addEventListener('message', event => {
    const trustedOrigin = event.origin.startsWith('chrome-extension://') || event.origin === 'https://arcusair.bdms.co.th' || event.origin === 'http://arcusair.bdms.co.th';
    const matchingHandoff = typeof handoff === 'string' && /^[a-f0-9]{32}$/.test(handoff) && event.data?.handoff === handoff;
    const sourceOk = window.opener && event.source === window.opener || (event.source === null && matchingHandoff);
    if(event.data?.type!=='HM_PILOT_CONTEXT') return;
    debug('handoff.received',{trustedOrigin,sourceMatchesOpener:!!window.opener && event.source===window.opener,sourceIsNull:event.source===null,hasHandoff:!!handoff,matchingHandoff,alreadyReceived:!!context,accepted:!!sourceOk && trustedOrigin && !context});
    if(!sourceOk || !trustedOrigin || context) return;
    context=event.data.context;
    debug('context.accepted',{hasPatient:!!context?.patientuid,hasVisit:!!context?.patientvisituid,hasToken:!!context?.incusToken,hasOrganisation:!!context?.organisationuid,hasRole:!!context?.roleuid});
    say('Patient context received. Building report…');
    if (beginReport && !resumeId) void beginReport();
  });
  window.HMHosted={
    subscribe(type,key,callback) {
      receive=callback; messageType=type;
      debug('page.subscribed',{reportType:type});
      const button=document.createElement('button');
      button.type='button';
      button.className='no-print';
      button.textContent=resumeId ? 'Open saved report' : 'Open server report';
      if (resumeId) button.hidden=true;
      document.querySelector('.toolbar').prepend(button);
      status.className='no-print';
      document.querySelector('.toolbar').prepend(status);
      say(resumeId ? 'Opening saved report…' : 'Waiting for patient data. If this stays blank, reload the extension, refresh ArcusAir, then open Home Medication Sheet again.');
      let started=false;
      let renderAttempt=0;
      beginReport = async () => {
        if (started) return;
        started=true;
        button.disabled=true;
        try {
          if(!resumeId && !context?.patientvisituid) {
            debug('handoff.retry',{hasOpener:!!window.opener});
            window.opener?.postMessage({type:'HM_PILOT_READY',handoff},'*');
            throw new Error('Patient data has not arrived. Reload the extension, refresh ArcusAir, and open Home Medication Sheet again.');
          }
          if(resumeId) {
            if(!/^[a-f0-9]{32}$/.test(resumeId)) throw new Error('Invalid report link');
            say('Opening saved report…');
            initialReady = api('/api/report-sessions/'+resumeId).then(waitReady);
            await initialReady;
            const expected=messageType==='LOAD_MED_TABLE_OPD'?'home-med-opd':'home-med-ipd';
            if(session.request.reportType!==expected) throw new Error('Report type does not match this page');
            const identity=session.request.identity;
            if(context && (context.patientuid!==identity.patientUid || context.patientvisituid!==identity.visitUid)) throw new Error('Patient context does not match saved report');
            context=context || {...session.source.patient,...session.displayContext,patientuid:identity.patientUid,patientvisituid:identity.visitUid,mode:expected==='home-med-opd'?'opd':'ipd'};
            if(!context.incusToken) {
              const revert=document.getElementById('btnRevert');
              if(revert) { revert.disabled=true; revert.title='Open a new pilot from ArcusAir to refresh live data'; }
            }
          } else {
            const boundary=HMReportBoundary.fromLegacy({type:messageType,context});
            say('Building report…');
            const reportContext=HMReportBoundary.buildContext(context);
            // A previous attempt may still be building or may have failed after
            // receiving an ID. Retry that report rather than creating a duplicate.
            if (session?.id && ['error','interrupted'].includes(session.status)) {
              initialReady=api('/api/report-sessions/'+session.id+'/refresh',{method:'POST',body:JSON.stringify({expectedRevision:session.revision,context:reportContext})}).then(linkSession);
            } else if (session?.id) {
              initialReady=api('/api/report-sessions/'+session.id).then(linkSession);
            } else {
              initialReady=api('/api/report-sessions',{method:'POST',body:JSON.stringify({request:boundary.request,context:reportContext})}).then(linkSession);
            }
            const [,rendered]=await Promise.all([initialReady,receive({type:messageType,context,renderAttempt:++renderAttempt})]);
            if (rendered === false) throw new Error('Report could not be displayed. Retry opening the report.');
          }
          if (resumeId && await receive({type:messageType,context,renderAttempt:++renderAttempt}) === false) throw new Error('Report could not be displayed. Retry opening the report.');
          say('Report ready. Edits save to this server session.');
          button.hidden=true;
        } catch(e) { debug('report.failed',{errorType:e.name,hasContext:!!context,serverState:session?.status||'not-created'}); started=false; button.hidden=false; say(e.message); } finally {button.disabled=false;}
      };
      button.addEventListener('click', () => void beginReport());
      debug('handoff.ready-sent',{hasOpener:!!window.opener});
      window.opener?.postMessage({type:'HM_PILOT_READY',handoff},'*'); // readiness only; no patient data
      if (resumeId) setTimeout(() => void beginReport(), 0);
      else if (context) setTimeout(() => void beginReport(), 0);
    },
  };
  window.BKNData={
    getServerUrl:async()=>location.origin,
    loadCapture:async(patientUid, visitUid)=>{
      if (!/^[a-f0-9]{24}$/i.test(patientUid || '') || !/^[a-f0-9]{24}$/i.test(visitUid || '')) return {};
      return api('/api/patients/' + encodeURIComponent(patientUid) + '/captures/' + encodeURIComponent(visitUid));
    },
    loadMedCache:async()=>{ await initialReady.catch(()=>{}); return session?.edits?.medicines ? {kind:'homeMedSheet',meds:session.edits.medicines,pharmNote:session.edits.pharmNote||''} : null; },
    saveMedCache(puid,vid,data) {
      const snapshot=structuredClone(data);
      saves=saves.then(async()=>{
        await initialReady;
        if(failedSave) throw new Error('Save stopped after a conflict/error. Reopen the pilot before editing further.');
        say('Saving…');
        session=await api('/api/report-sessions/'+session.id+'/edits',{method:'PUT',body:JSON.stringify({expectedRevision:session.revision,edits:{medicines:snapshot.meds,pharmNote:snapshot.pharmNote||''}})});
        window.__HM_HOSTED_DEBUG__={status:session.status,revision:session.revision,reportType:session.request.reportType};
        say('Saved.');
      }).catch(e=>{failedSave=true;say('Not saved: '+e.message);});
      return saves;
    },
    async serverFetch(path,opts={}) {
      try {
        if(path==='/api/report/home-med-api'||path==='/api/report/home-med-opd') {
          await initialReady;
          const body=JSON.parse(opts.body||'{}');
          if(body.forceLive) {
            if(!context?.incusToken) throw new Error('Open a new pilot from ArcusAir for live refresh.');
            await saves;
            if(failedSave) throw new Error('Resolve the save error before refreshing.');
            say('Refreshing live report…');
            await waitReady(await api('/api/report-sessions/'+session.id+'/refresh',{method:'POST',body:JSON.stringify({expectedRevision:session.revision,context:HMReportBoundary.buildContext(context)})}));
            say('Live report refreshed.');
          }
          return {ok:true,status:200,json:session.source};
        }
        return {ok:true,status:200,json:await api(path,opts)};
      }catch(e){return {ok:false,status:0,error:e.message};}
    },
  };
})();
