"use strict";
// Only staff display names cross this bridge; patient data and tokens stay in ArcusAir.
(() => {
  if (location.origin !== 'http://10.134.110.81:8765' ||
      !['/static/hmq/dashboard.html', '/hmq-dashboard', '/hmq-dashboard.html'].includes(location.pathname)) return;
  let pending = false;
  window.addEventListener('message', async event => {
    if (event.source !== window || event.origin !== location.origin ||
        event.data?.type !== 'BKN_HMQ_REQUEST_STAFF' || pending ||
        typeof event.data.requestId !== 'string' || event.data.requestId.length > 100) return;
    pending = true;
    const requestId = event.data.requestId;
    try {
      const result = await chrome.runtime.sendMessage({type: 'BKN_HMQ_STAFF_NAME'});
      window.postMessage({type: 'BKN_HMQ_STAFF_RESULT', requestId,
        name: result?.ok ? result.name || '' : '', ambiguous: !!result?.ambiguous}, location.origin);
    } catch (_) {
      window.postMessage({type: 'BKN_HMQ_STAFF_RESULT', requestId, name: ''}, location.origin);
    } finally { pending = false; }
  });
})();
