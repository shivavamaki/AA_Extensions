"use strict";
(() => {
  const params = new URLSearchParams(location.hash.slice(1));
  const nonce = params.get('opdEmbed');
  if (!/^[a-f0-9]{32}$/.test(nonce || '') || window.parent === window) return;
  const origin = 'https://arcusair.bdms.co.th';
  let receive = null, accepted = false;
  const send = (type, extra = {}) => parent.postMessage({type, nonce, ...extra}, origin);
  const imageRequests = new Map();
  window.HMEmbed = {
    image(url) {
      if (!imageRequests.has(url)) imageRequests.set(url, new Promise(resolve => {
        chrome.runtime.sendMessage({type:'BKN_SERVER_PROXY',url,method:'GET',responseType:'imageDataUrl'}, result => {
          const error = chrome.runtime.lastError;
          resolve(!error && result?.ok && /^data:image\//.test(result.dataUrl || '') ? result.dataUrl : '');
        });
      }));
      return imageRequests.get(url);
    },
    subscribe(type, key, callback) {
      receive = callback;
      document.body.classList.add('toolbar-collapsed', 'opd-embedded');
      const style = document.createElement('style');
      style.textContent = '.opd-embedded #reviewStatus,.opd-embedded .toolbar,.opd-embedded #toolbarRibbon{display:none!important}.opd-embedded{padding:8px calc(30vw + 20px) 8px 8px!important}.opd-embedded .review-area{margin:0!important}@media(max-width:800px){.opd-embedded{padding:8px!important}.opd-embedded #histPanel{position:static!important;width:100%!important;margin-top:12px;max-height:none!important}}';
      document.head.append(style);
      send('BKN_OPD_READY');
    },
    summary(data) { send('BKN_OPD_SUMMARY', {data}); },
    status(text) { send('BKN_OPD_STATUS', {text}); },
  };
  window.addEventListener('message', event => {
    if (event.origin !== origin || event.source !== parent || event.data?.nonce !== nonce ||
        event.data?.type !== 'BKN_OPD_CONTEXT' || !receive || accepted) return;
    const context = event.data.context;
    if (!/^[a-f0-9]{24}$/i.test(context?.patientuid || '') || !/^[a-f0-9]{24}$/i.test(context?.patientvisituid || '')) return;
    accepted = true;
    receive({type:'LOAD_MED_TABLE_OPD', context:{...context, mode:'opd'}});
  });
})();
