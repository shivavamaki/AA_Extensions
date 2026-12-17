"use strict";

(() => {
  const shared = window.ArcusShared;
  const {state, CONFIG} = shared;
  const exactOrder = /^[OE][0-9]+$/;
  const uid = /^[a-f0-9]{24}$/i;
  const detailsSelector = 'md-content[ng-if="vm.showdetailspanel"]';
  const roleSelector = 'div[layout="column"][show-gt-sm].font-size-14-imp.ng-binding';
  const currentRoute = () => location.hash.split('?')[0];
  const onWorkbench = () => currentRoute() === CONFIG.routes.dispenseWorkbench;
  const onDispensePage = () => currentRoute() === CONFIG.routes.dispenseToDept;
  const normalize = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  const hn = value => normalize(value).replace(/[\s-]/g, '').toUpperCase();
  const queueStatus = order => window.ArcusAutomation.getQueueOrderStatus(order);
  let view = null;
  let server = '';
  let pendingCase = null;
  let preparedOrder = null;
  let selecting = false;
  let reviewOrder = '';
  let requestId = 0;
  let refreshTimer;
  let lastRange = '';
  let allStatusLabels = [];

  function step(label, detail = '') {
    window.ArcusPanel?.setStep(label, detail);
    window.ArcusPanel?.setStatus(detail || label);
    if (pendingCase) view?.setStatus(detail ? `${label} · ${detail}` : label);
  }

  function paint() {
    const button = document.getElementById('arcus-queue-link');
    if (!button) return;
    const visible = onWorkbench() && shared.getEffectivePharmacyType() === 'outpatient';
    if (button.hidden === !!visible) button.hidden = !visible;
    const pressed = String(!!view);
    if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    const disabled = selecting || !!pendingCase || state.isRunning;
    if (button.disabled !== disabled) button.disabled = disabled;
  }

  function pharmacistActive() {
    const headers = [...document.querySelectorAll(roleSelector)].filter(el =>
      shared.isVisible(el) && shared.textOf(el).includes(' - '));
    return headers.length > 0 && headers.every(el => shared.textOf(el).split(' - ').at(-1) === 'Pharmacist');
  }

  function openOrder() {
    const panels = [...document.querySelectorAll(detailsSelector)].filter(shared.isVisible);
    if (panels.length !== 1) return null;
    const panel = panels[0];
    const headings = [...panel.querySelectorAll('h4')].filter(el => shared.isVisible(el) && /^Order Details\b/i.test(shared.textOf(el)));
    const number = headings.length === 1 ? shared.textOf(headings[0]).match(/\(\s*([OE][0-9]+)\s*\)\s*$/)?.[1] : '';
    return exactOrder.test(number || '') ? {panel, number} : null;
  }

  const statusSelector = () => document.querySelector('md-select#statusuid');

  function hasAllStatuses(select = statusSelector()) {
    const labels = (shared.textOf(select?.querySelector('md-select-value')) || select?.getAttribute('aria-label') || '')
      .replace(/^Status:\s*/i, '').split(',').map(label => normalize(label).toLowerCase());
    return labels.includes('all') || (labels.includes('allocated') && labels.includes('dispensed') &&
      labels.length === allStatusLabels.length &&
      allStatusLabels.every(label => labels.includes(label)));
  }

  function statusMenu(select) {
    const ids = [select.getAttribute('aria-owns'), select.getAttribute('aria-controls')].filter(Boolean).join(' ').split(/\s+/);
    return ids.map(id => document.getElementById(id)).find(el => el?.querySelector('md-option'));
  }

  async function selectAllStatuses() {
    checkWorkbench(false);
    const select = statusSelector();
    if (hasAllStatuses(select) && select?.getAttribute('aria-expanded') !== 'true') return;
    if (!shared.isVisible(select) || select.matches('[disabled], [aria-disabled="true"]')) {
      throw Error('ArcusAir Status is unavailable. Select All in the workbench');
    }
    const isOpen = () => select.isConnected && select.getAttribute('aria-expanded') === 'true';
    const readLabel = option => normalize(shared.textOf(option.querySelector('.md-text') || option)).toLowerCase();
    if (!isOpen()) select.click();
    try {
      const menu = await shared.waitFor(() => {
        const candidate = statusMenu(select);
        return isOpen() && shared.isVisible(candidate) && candidate;
      }, 3000);
      checkWorkbench(false);
      if (!menu) throw Error('ArcusAir Status menu did not open. Select All in the workbench');
      const options = [...menu.querySelectorAll('md-option')];
      allStatusLabels = [...new Set(options.map(readLabel).filter(label => label && label !== 'all'))];
      const all = options.filter(option => readLabel(option) === 'all' && shared.isVisible(option));
      if (!hasAllStatuses(select) && all.length === 1 && !all[0].matches('[disabled], [aria-disabled="true"]')) {
        if (all[0].getAttribute('aria-selected') !== 'true' && !all[0].hasAttribute('selected')) all[0].click();
      }
    } finally {
      if (isOpen()) {
        const backdrop = [...document.querySelectorAll('.md-select-backdrop')].find(shared.isVisible);
        if (backdrop) backdrop.click();
        else (statusMenu(select)?.querySelector('md-select-menu') || select).dispatchEvent(
          new KeyboardEvent('keydown', {key:'Escape', code:'Escape', keyCode:27, which:27, bubbles:true}));
      }
    }
    const applied = await shared.waitFor(() => !isOpen() && hasAllStatuses(), 3000);
    if (!applied) throw Error('In ArcusAir Status, select All');
    checkWorkbench();
  }

  const pharmacistWorkbench = () => onWorkbench() && shared.getEffectivePharmacyType() === 'outpatient' && pharmacistActive();

  function checkWorkbench(requireStatuses = true) {
    if (state.stopRequested || !pharmacistWorkbench() ||
        window.ArcusPaperless?.isActive() || window.ArcusAutoOverride?.state.busy || shared.findOpenDialog()) {
      throw Error('Dispensing mode needs the signed-in outpatient pharmacist workbench with alerts cleared');
    }
    if (requireStatuses && !hasAllStatuses()) throw Error('In ArcusAir Status, select All');
  }

  const searchButton = () => document.querySelector('button#searchdispense');

  async function submitWorkbenchSearch(number) {
    checkWorkbench();
    const button = await shared.waitFor(() => {
      const search = searchButton();
      return shared.isVisible(search) && search.getAttribute('aria-disabled') !== 'true' && search;
    }, 5000);
    checkWorkbench();
    if (!button || button !== searchButton()) throw Error('ArcusAir Search is unavailable');
    if (number && document.querySelector('input#ordernumber')?.value !== number) {
      throw Error('ArcusAir Order Number changed before Search');
    }
    button.click();
    const settled = await window.ArcusDriver.waitForSettle({timeoutMs:10000});
    if (!settled.ok) throw Error('ArcusAir Search did not finish');
    checkWorkbench();
  }

  async function searchOrder(number) {
    await selectAllStatuses();
    const input = document.querySelector('input#ordernumber');
    if (!shared.isVisible(input) || input.readOnly) throw Error('ArcusAir Order Number is unavailable');
    window.ArcusDriver.setNativeValue(input, number);
    if (input.value !== number) throw Error('ArcusAir did not accept the prescription number');
    await submitWorkbenchSearch(number);
    const matchingInput = await shared.waitFor(() =>
      shared.findOpenDialog() || document.querySelector('input#ordernumber')?.value === number, 5000);
    if (!matchingInput) throw Error('ArcusAir could not confirm the prescription search');
    checkWorkbench();
  }

  async function selectOrder(number) {
    await searchOrder(number);
    await shared.waitFor(() => queueStatus(number)?.first || shared.findOpenDialog(), 5000);
    checkWorkbench();
    const result = queueStatus(number);
    if (!result?.first) throw Error('The first ArcusAir result must match this order number');
    const existing = openOrder();
    if (existing?.number === number) return existing;
    result.element.click();
    const order = await shared.waitFor(() => {
      const selected = openOrder();
      return (selected?.number === number ? selected : null) || shared.findOpenDialog();
    }, 8000);
    checkWorkbench();
    if (order?.number !== number) throw Error('ArcusAir did not open the matching prescription');
    return order;
  }

  async function previewCase(item) {
    if (!view || selecting || pendingCase || state.isRunning || !pharmacistWorkbench()) return;
    preparedOrder = null;
    const number = item.arcusOrderNumber;
    if (reviewOrder !== number) {
      reviewOrder = '';
      window.dispatchEvent(new Event('bkn-dispensing-mode-change'));
    }
    if (!exactOrder.test(number || '')) {
      view.setStatus('เคสนี้ไม่มีเลขใบสั่งยา ArcusAir', true);
      return;
    }
    selecting = true;
    requestId++;
    view.setPending(true, false);
    view.setStatus(`กำลังเปิดใบสั่งยา ${number} ใน ArcusAir…`);
    paint();
    try {
      const order = await selectOrder(number);
      reviewOrder = number;
      window.dispatchEvent(new Event('bkn-dispensing-mode-change'));
      if (item.status !== 'completed') {
        const identity = await readIdentity(order);
        preparedOrder = {caseId:item.id, revision:item.resentAt || item.createdAt || '', order, identity};
      }
      view.setReady(item.id);
      view.setStatus(`ใบสั่งยา ${number} เปิดใน ArcusAir แล้ว`);
    } catch (error) {
      view.setStatus(error.message, true);
    } finally {
      selecting = false;
      view.setPending(false);
      paint();
    }
  }

  async function readIdentity(order) {
    const page = await window.MedicationJourney?.extractAngularContextFromPage?.();
    const selected = page?._raw?.dispensePanel;
    const user = page?._raw?.UserContext;
    const current = openOrder();
    if (current?.number !== order.number || current.panel !== order.panel || !pharmacistActive() ||
        !page?._raw?.arcusHdrs?.['incus-token'] || !uid.test(selected?.patientuid || '') ||
        !uid.test(selected?.patientvisituid || '') || !selected?.orderId || !hn(selected.hn)) {
      throw Error('ArcusAir did not confirm the selected order and patient visit');
    }
    return {orderId:selected.orderId, patientuid:selected.patientuid, patientvisituid:selected.patientvisituid,
      hn:hn(selected.hn), pharmacist:normalize(user?.DisplayName || user?.displayName).slice(0, 160)};
  }

  const statusConfirmed = number => pharmacistWorkbench() && !shared.findOpenDialog() && queueStatus(number)?.status === 'dispensed';

  async function confirmWorkbenchStatus(operation) {
    const number = operation.orderNumber;
    const workbenchReady = await shared.waitFor(() => operation.cancelled || (pharmacistWorkbench() && !shared.findOpenDialog() &&
      shared.isVisible(statusSelector()) && shared.isVisible(document.querySelector('input#ordernumber')) &&
      shared.isVisible(document.querySelector('button#searchdispense'))), CONFIG.maxRouteWaitMs);
    if (!workbenchReady || operation.cancelled) throw Error('Review the dispense outcome in ArcusAir before completing the queue case');
    if (!statusConfirmed(number)) {
      await searchOrder(number);
      await shared.waitFor(() => operation.cancelled || statusConfirmed(number), 10000);
    }
    if (operation.cancelled || !statusConfirmed(number)) throw Error('ArcusAir has not shown Dispensed. The queue case remains open');
  }

  function finishManualTracking(operation) {
    if (pendingCase !== operation) return;
    pendingCase = null;
    view.setSaveRetry(false);
    view.setPending(false);
    paint();
  }

  async function saveManualCompletion(operation = pendingCase) {
    if (!operation?.confirmed || operation.saving || pendingCase !== operation) return;
    operation.saving = true;
    view.setSaveRetry(false);
    view.setPending(true, false);
    try {
      const result = await chrome.runtime.sendMessage({type:'OPD_DISPENSING_COMPLETE', server,
        caseId:operation.id, orderNumber:operation.orderNumber, revision:operation.revision, identity:operation.identity});
      if (!result?.ok) throw Error(result?.error || 'บันทึกคิวไม่สำเร็จ');
      view.updateCase(result.case);
      view.setStatus(`บันทึกจ่ายยาเสร็จ ${operation.orderNumber}`);
      finishManualTracking(operation);
    } catch (error) {
      view.setStatus(error.message, true);
      view.setPending(true, true);
      view.setSaveRetry(true);
    } finally {
      operation.saving = false;
    }
  }

  async function watchManualDispense(operation) {
    try {
      const started = await shared.waitFor(() => operation.cancelled || onDispensePage() || operation.visitedConfirmPage ||
        operation.confirmRequested || statusConfirmed(operation.orderNumber), CONFIG.maxManualOverrideWaitMs);
      if (!started || operation.cancelled) throw Error('ยกเลิกการรอยืนยันการจ่ายยา');
      // Wait for staff to return from ArcusAir's native confirmation page.
      const returned = await shared.waitFor(() => operation.cancelled || (onWorkbench() && !shared.findOpenDialog()), CONFIG.maxManualOverrideWaitMs);
      if (!returned || operation.cancelled) throw Error('ยกเลิกการรอยืนยันการจ่ายยา');
      if (!operation.confirmRequested) throw Error('ยังไม่ได้ยืนยันจ่ายยาใน ArcusAir เคสยังอยู่ในคิว');
      await confirmWorkbenchStatus(operation);
      operation.confirmed = true;
      await saveManualCompletion(operation);
    } catch (error) {
      view?.setStatus(error.message, true);
      finishManualTracking(operation);
    }
  }

  function trackNativeClick(event) {
    if (!event.isTrusted || !view) return;
    const button = event.target.closest('button');
    if (!button) return;
    if (pendingCase && onDispensePage() && button.getAttribute('ng-click')?.replace(/\s/g, '').replace(/;$/, '') === 'vm.verifyDispense()') {
      if (shared.isVisible(button) && button.getAttribute('aria-disabled') !== 'true' &&
          [...document.querySelectorAll('md-content td')].some(cell => shared.isVisible(cell) && shared.textOf(cell) === pendingCase.orderNumber)) {
        pendingCase.confirmRequested = true;
      }
      return;
    }
    if (!button.matches(CONFIG.actionSelectors.dispenseFromWorkbench) || selecting || pendingCase || state.isRunning || !pharmacistWorkbench()) return;
    const item = view.readyCase();
    const order = openOrder();
    const row = order && queueStatus(order.number);
    if (!item || !order || !order.panel.contains(button) || !shared.isVisible(button) || button.getAttribute('aria-disabled') === 'true' ||
        item.arcusOrderNumber !== order.number || !row?.first || row.status === 'dispensed' ||
        preparedOrder?.caseId !== item.id || preparedOrder.order.panel !== order.panel ||
        preparedOrder.revision !== (item.resentAt || item.createdAt || '') || preparedOrder.identity.hn !== hn(item.hn)) return;
    requestId++;
    const operation = pendingCase = {id:item.id, orderNumber:order.number, revision:preparedOrder.revision,
      identity:preparedOrder.identity, cancelled:false, confirmed:false, confirmRequested:false, saving:false};
    view.setPending(true);
    view.setStatus(`รอยืนยันจ่ายยา ${order.number} ใน ArcusAir…`);
    paint();
    void watchManualDispense(operation);
  }

  function syncOverlay() {
    const root = document.documentElement;
    if (!view || !root) return;
    const {host} = view;
    // Keep the original overlay and its selected case when Angular rebuilds the workbench.
    if (host.parentNode !== root) root.append(host);
    const workbench = pharmacistWorkbench();
    const covers = (!workbench && !onDispensePage()) || !!shared.findOpenDialog() || [...document.querySelectorAll(
      'md-backdrop.md-dialog-backdrop, .md-open-menu-container.md-active, .md-select-menu-container.md-active'
    )].some(shared.isVisible);
    if (host.inert !== covers) host.inert = covers;
    view.setWorkbenchAvailable(workbench);
  }

  function close() {
    if (!view || selecting || pendingCase) return;
    view.host.remove();
    view = null;
    preparedOrder = null;
    reviewOrder = '';
    clearInterval(refreshTimer);
    lastRange = '';
    requestId++;
    window.dispatchEvent(new Event('bkn-dispensing-mode-change'));
    paint();
    document.getElementById('arcus-queue-link')?.focus();
  }

  async function refresh(quiet = false) {
    if (!view || selecting || pendingCase || !pharmacistWorkbench()) return;
    const id = ++requestId;
    const range = view.range();
    const key = `${range.from}/${range.to}`;
    if (key !== lastRange) view.setQueue([]);
    if (!quiet) view.setStatus('กำลังโหลดคิว…');
    try {
      const result = await chrome.runtime.sendMessage({type:'OPD_DISPENSING_LIST', server, ...range});
      if (id !== requestId || !view || pendingCase) return;
      if (!result?.ok || !Array.isArray(result.queue)) throw Error(result?.error || 'โหลดคิวไม่สำเร็จ');
      view.setQueue(result.queue);
      lastRange = key;
      if (!quiet) view.setStatus('');
      return true;
    } catch (error) {
      if (id === requestId && view && !pendingCase && !quiet) view.setStatus(error.message, true);
    }
  }

  let opening = false;
  async function openMode() {
    if (view) { view.focus(); return; }
    if (opening || state.isRunning) return;
    opening = true;
    try {
      checkWorkbench(false);
      server = await window.BKNData?.getServerUrl?.();
      if (!server) throw Error('Pharmacy server unavailable');
      checkWorkbench(false);
      if (state.isRunning) throw Error('Wait for the current workbench task');
      const dashboardUrl = /^https?:\/\//i.test(server) ? new URL('/opd-dashboard', server).href : '';
      const openCaller = async () => {
        try {
          const result = await chrome.runtime.sendMessage({type:'OPD_QUEUE_CALLER_OPEN'});
          if (!result?.ok) throw Error(result?.error || 'เปิดระบบเรียกคิวไม่สำเร็จ');
        } catch (error) { view?.setStatus(error.message, true); }
      };
      view = window.ArcusDispensingView.create({close, refresh, select:previewCase, retrySave:saveManualCompletion, dashboardUrl, openCaller, stop:() => {
        if (!pendingCase) return;
        pendingCase.cancelled = true;
        if (pendingCase.confirmed && !pendingCase.saving) {
          view.setStatus('ยกเลิกการบันทึกคิวที่จ่ายยาแล้ว', true);
          finishManualTracking(pendingCase);
        }
      }});
      paint();
      syncOverlay();
      window.dispatchEvent(new Event('bkn-dispensing-mode-change'));
      view.focus();
      refreshTimer = setInterval(() => refresh(true), 30000);
      await refresh();
    } catch (error) {
      step('Dispensing mode unavailable', error.message);
    } finally {
      opening = false;
    }
  }

  window.ArcusDispensingMode = {isOpen:() => !!view || opening, reviewOrder:() => reviewOrder};
  document.addEventListener('click', event => {
    if (event.isTrusted && event.target.closest('#arcus-queue-link')) void openMode();
  });
  document.addEventListener('click', trackNativeClick, true);
  let renderPending = false;
  function scheduleRender() {
    if (renderPending) return;
    renderPending = true;
    requestAnimationFrame(() => { renderPending = false; paint(); syncOverlay(); });
  }
  new MutationObserver(scheduleRender).observe(document, {childList:true, subtree:true, attributes:true, attributeFilter:['class','style','open','hidden']});
  window.addEventListener('hashchange', event => {
    if (pendingCase && event.newURL && new URL(event.newURL).hash.split('?')[0] === CONFIG.routes.dispenseToDept) pendingCase.visitedConfirmPage = true;
    scheduleRender();
  });
  paint();
})();
