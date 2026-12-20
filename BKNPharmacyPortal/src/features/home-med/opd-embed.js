"use strict";
(() => {
  const params = new URLSearchParams(location.hash.slice(1));
  const nonce = params.get('opdEmbed');
  if (!/^[a-f0-9]{32}$/.test(nonce || '') || window.parent === window) return;
  const origin = 'https://arcusair.bdms.co.th';
  let receive = null, accepted = false, note = null;
  let filterHistory, historyHover, historyTarget, historyScrollTop;
  const send = (type, extra = {}) => parent.postMessage({type, nonce, ...extra}, origin);
  function reportHistoryTarget() {
    if (!historyHover) return;
    const list = document.getElementById('histList');
    let target = null;
    if (list && historyTarget?.isConnected) {
      const row = historyTarget.getBoundingClientRect();
      const viewport = list.getBoundingClientRect();
      const top = Math.max(row.top, viewport.top, 0);
      const bottom = Math.min(row.bottom, viewport.bottom, window.innerHeight);
      if (top < bottom && row.left < row.right) target = {left:row.left, right:row.right, top, bottom};
    }
    send('BKN_OPD_HISTORY_TARGET', {requestId:historyHover.requestId, target});
  }
  function refreshHistoryHover() {
    if (!historyHover) return;
    historyTarget = filterHistory?.(historyHover.medicine);
    historyTarget?.scrollIntoView({block:'nearest'});
    reportHistoryTarget();
  }
  function clearHistoryHover() {
    if (!historyHover) return;
    historyHover = historyTarget = null;
    filterHistory?.(null);
    const list = document.getElementById('histList');
    if (list && Number.isFinite(historyScrollTop)) list.scrollTop = historyScrollTop;
    historyScrollTop = undefined;
  }
  const imageRequests = new Map();
  window.HMEmbed = {
    image(url) {
      if (!imageRequests.has(url)) {
        const request = new Promise(resolve => {
          chrome.runtime.sendMessage({type:'BKN_SERVER_PROXY',url,method:'GET',responseType:'imageDataUrl'}, result => {
            const error = chrome.runtime.lastError;
            resolve(!error && result?.ok && /^data:image\//.test(result.dataUrl || '') ? result.dataUrl : '');
          });
        });
        imageRequests.set(url, request);
        // Coalesce simultaneous consumers. Later requests revalidate the
        // original URL with the server's image ETag, including after failures.
        const clear = () => { if (imageRequests.get(url) === request) imageRequests.delete(url); };
        request.then(clear, clear);
      }
      return imageRequests.get(url);
    },
    subscribe(type, key, callback) {
      receive = callback;
      note = document.getElementById('histNoteBlock');
      document.body.classList.add('toolbar-collapsed', 'opd-embedded');
      const style = document.createElement('style');
      style.textContent = '.opd-embedded #reviewStatus,.opd-embedded .toolbar,.opd-embedded #toolbarRibbon{display:none!important}.opd-embedded{padding:8px calc(30vw + 20px) 8px 8px!important}.opd-embedded .review-area{margin:0!important}@media(max-width:800px){.opd-embedded{padding:8px!important}.opd-embedded #histPanel{position:static!important;width:100%!important;margin-top:12px;max-height:none!important}}';
      style.textContent += '.opd-history-only{padding:0!important}.opd-history-only > :not(#histPanel){display:none!important}.opd-history-only #histPanel{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;max-height:none!important;margin:0!important;box-sizing:border-box}.opd-history-only #histNoteBlock{display:none!important}';
      document.head.append(style);
      send('BKN_OPD_READY');
    },
    summary(data) { send('BKN_OPD_SUMMARY', {data}); },
    status(text) { send('BKN_OPD_STATUS', {text}); },
    medicationTags(tags) { send('BKN_OPD_TAGS', {tags}); },
    bindHistoryHover(filter) { filterHistory = filter; },
    refreshHistoryHover,
  };
  window.addEventListener('message', event => {
    if (event.origin !== origin || event.source !== parent || event.data?.nonce !== nonce) return;
    if (event.data.type === 'BKN_OPD_VIEW') {
      if (!event.data.history) clearHistoryHover();
      document.body.classList.toggle('opd-history-only', event.data.history === true);
      return;
    }
    if (event.data.type === 'BKN_OPD_HISTORY_HOVER' && document.body.classList.contains('opd-history-only')) {
      const {medicine, requestId} = event.data;
      if (Number.isInteger(requestId) && typeof medicine?.code === 'string' && typeof medicine?.name === 'string') {
        if (!historyHover) historyScrollTop = document.getElementById('histList')?.scrollTop;
        historyHover = {medicine, requestId};
        refreshHistoryHover();
      } else if (medicine === null) {
        clearHistoryHover();
      }
      return;
    }
    if (event.data.type === 'BKN_OPD_MOUNT_NOTE') {
      const index = event.data.index;
      if (!note || !Number.isInteger(index) || index < 0) return;
      try {
        const target = parent.frames[index]?.document;
        const expected = new URL('opd-note.html#opdNote=' + nonce, location.href).href;
        if (target?.URL === expected && target.body && note.ownerDocument !== target) {
          note.querySelector('#pharmNoteStatus').setAttribute('role', 'status');
          target.body.append(note);
        }
      } catch (_) {
        // A sibling can navigate or change index while its document loads.
      }
      return;
    }
    if (event.data.type !== 'BKN_OPD_CONTEXT' || !receive || accepted) return;
    const context = event.data.context;
    if (!/^[a-f0-9]{24}$/i.test(context?.patientuid || '') || !/^[a-f0-9]{24}$/i.test(context?.patientvisituid || '')) return;
    accepted = true;
    receive({type:'LOAD_MED_TABLE_OPD', context:{...context, mode:'opd'}});
  });
  window.addEventListener('scroll', reportHistoryTarget, true);
  window.addEventListener('resize', reportHistoryTarget);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') send('BKN_OPD_CLOSE');
  });
})();
