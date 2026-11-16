'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const time = value => new Date(value).toLocaleString('en-GB', {timeZone:'Asia/Bangkok'});
  let user, current, pairingToken, busy = false, controls, cameraGeneration = 0;
  let pending;
  try { pending = JSON.parse(sessionStorage.getItem('bkn.pending') || 'null'); } catch {}
  function message(text, error = false) { $('message').textContent = text; $('message').classList.toggle('error', error); }
  function remember() { try { pending ? sessionStorage.setItem('bkn.pending', JSON.stringify(pending)) : sessionStorage.removeItem('bkn.pending'); } catch {} }
  async function api(path, data, token) {
    const response = await fetch(path, {method:data === undefined ? 'GET' : 'POST', credentials:'same-origin',
      headers:{'Content-Type':'application/json', ...(token ? {Authorization:'Bearer '+token} : {})},
      body:data === undefined ? undefined : JSON.stringify(data), signal:AbortSignal.timeout(20000)});
    const result = await response.json();
    if (!response.ok) { const error = Error(result.error || 'Request failed'); error.status = response.status; throw error; }
    return result;
  }
  function lock(value) { busy = value; $('scan').disabled = value || !!pending; $('submit').disabled = value; $('pair').disabled = value; $('logout').disabled = value || !!pending; }
  async function session() {
    try {
      user = await api('/mobile/session');
      $('staff').textContent = user.staffId;
      $('registration').textContent = 'Phone registered until '+time(user.expiresAt)+' (Bangkok). Renewed automatically when you return before expiry.';
      $('workspace').hidden = false; $('enroll').hidden = true;
      if (pending && pending.staffId !== user.staffId) { message('A submission from another staff session is unresolved. Keep this tab and ask the workstation to review it.', true); lock(true); return; }
      message('Ready. Scan an order published for your account.');
      if (pending) {
        $('order-card').hidden = false; $('order-number').textContent = pending.orderNumber;
        $('pending-note').textContent = 'Earlier submission is not confirmed. Retry the same submission; do not prepare the order twice.';
        message('An earlier submission has no confirmed response. Retry to check it.', true);
      }
      lock(false);
    } catch (error) {
      user = null; $('workspace').hidden = true; $('enroll').hidden = false;
      message(error.status === 401 ? 'Register this browser once using your pharmacy-server account. Use the same browser on future visits.' : error.message, error.status !== 401);
    }
  }
  $('pair').onclick = async () => {
    lock(true);
    try {
      const result = await api('/mobile/pairings', {}); pairingToken = result.pollToken;
      $('pair-code').textContent = result.code; $('pair-expiry').textContent = 'Approve before '+time(result.expiresAt)+' (Bangkok).';
      $('pairing').hidden = false; message('Approve this code at your hospital workstation, then check approval.');
    } catch (error) { message(error.message, true); }
    finally { lock(false); }
  };
  $('pair-status').onclick = async () => {
    $('pair-status').disabled = true;
    try {
      const result = await api('/mobile/pairings/status', {}, pairingToken);
      if (result.state === 'paired') { pairingToken = null; $('pairing').hidden = true; await session(); }
      else message('Waiting for workstation approval.');
    } catch (error) { message(error.message, true); }
    finally { $('pair-status').disabled = false; }
  };
  function stopCamera() {
    cameraGeneration++;
    controls?.stop(); controls = null;
    const stream = $('video').srcObject;
    stream?.getTracks().forEach(track => track.stop());
    $('video').srcObject = null; $('camera').hidden = true;
  }
  async function lookup(order) {
    if (busy || pending) { message('Resolve the pending submission before scanning another order.', true); return; }
    stopCamera(); lock(true); current = null; $('order-card').hidden = true;
    try {
      const result = await api('/mobile/order-lookup', {orderNumber:order.trim()}); current = result.package;
      $('order-number').textContent = current.orderNumber;
      $('revision').textContent = 'Revision '+current.revision+' · Snapshot '+time(current.sourceCapturedAt)+' · Expires '+time(current.validUntil)+' (Bangkok)';
      $('medicines').replaceChildren();
      for (const row of current.medicineRows) {
        const item = document.createElement('li'); item.textContent = row.code;
        const status = document.createElement('span'); status.textContent = current.sourceEvent === 'first_check_allocate_clicked'
          ? 'First Check allocation clicked; barcode and allocation result not verified'
          : row.sourceChecked ? 'Checked in source snapshot' : 'Not checked in source snapshot';
        item.append(status); $('medicines').append(item);
      }
      $('pending-note').textContent = ''; $('order-card').hidden = false;
      message('Review the published order. This is a snapshot, not a live ArcusAir order.');
    } catch (error) { message(error.message, true); }
    finally { lock(false); }
  }
  $('scan').onclick = async () => {
    if (busy || pending) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { message('Camera access needs HTTPS and browser permission.', true); return; }
    stopCamera(); const generation = cameraGeneration;
    $('camera').hidden = false; message('Point the rear camera at the order barcode or QR code.');
    try {
      const reader = new ZXingBrowser.BrowserMultiFormatReader();
      const acquired = await reader.decodeFromConstraints({video:{facingMode:{ideal:'environment'}},audio:false}, $('video'), (result, error, scannerControls) => {
        if (!result || generation !== cameraGeneration || busy) return;
        scannerControls.stop(); void lookup(result.getText());
      });
      if (generation !== cameraGeneration) acquired.stop(); else controls = acquired;
    } catch { stopCamera(); message('Camera could not start. Check camera permission or enter the printed order number.', true); }
  };
  $('stop-camera').onclick = stopCamera;
  $('lookup').onsubmit = event => { event.preventDefault(); void lookup($('order-input').value); };
  $('submit').onclick = async () => {
    if (busy || !user || (!current && !pending)) return;
    if (!pending) {
      if (Date.parse(current.validUntil) <= Date.now()) { message('This order package expired. Ask the workstation for today’s package.', true); return; }
      if (!confirm('Submit a preparation acknowledgement for '+current.orderNumber+'?')) return;
      pending = {id:'sub_'+crypto.randomUUID().replaceAll('-',''), packageId:current.packageId,
        revision:current.revision, orderNumber:current.orderNumber, staffId:user.staffId}; remember();
    }
    lock(true);
    try {
      const result = await api('/mobile/packages/'+pending.packageId+'/submissions', {submissionId:pending.id, revision:pending.revision, action:'preparation_acknowledged'});
      if (result.submissionId !== pending.id) throw Error('Confirmation did not match. Retry the same submission.');
      message('Submitted for internal review. This does not confirm saving to the pharmacy server.');
      pending = null; remember(); current = null; $('order-card').hidden = true;
    } catch (error) {
      message(error.message+' Keep this tab. Nothing is marked submitted until confirmed.', true);
      $('pending-note').textContent = 'Retry uses the same submission ID. For an expired/changed order, ask the workstation to review this pending record.';
    } finally { lock(false); }
  };
  $('logout').onclick = async () => {
    if (!confirm('Remove this phone registration? Workstation approval will be needed to use it again.')) return;
    stopCamera();
    try { await api('/mobile/logout', {}); current = null; $('order-card').hidden = true; await session(); }
    catch (error) { message(error.message, true); }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopCamera(); });
  window.addEventListener('pagehide', stopCamera);
  void session();
})();
