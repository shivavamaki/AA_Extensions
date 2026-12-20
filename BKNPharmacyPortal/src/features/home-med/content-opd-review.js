"use strict";
(() => {
  const guard = Symbol.for('BKN_OPD_REVIEW');
  if (document[guard]) return;
  let sheetUrl, noteUrl;
  try {
    sheetUrl = chrome.runtime.getURL('src/features/home-med/OPD-Sheet.html');
    noteUrl = chrome.runtime.getURL('src/features/home-med/opd-note.html');
  } catch (_) {
    return;
  }
  document[guard] = true;
  const route = '#!/pharmacy/dispenseworkbench/pharmacy/dispense';
  const selector = 'md-content[ng-if="vm.showdetailspanel"]';
  let active = null, scheduled = null;
  const listeners = new AbortController();
  function hasExtensionContext() {
    if (listeners.signal.aborted) return false;
    try {
      if (chrome.runtime?.id) return true;
    } catch (_) {
      // Chrome can invalidate this content script while the ArcusAir tab stays open.
    }
    listeners.abort();
    observer.disconnect();
    clearTimeout(scheduled);
    clear();
    delete document[guard];
    return false;
  }
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function pharmacistRoleEnabled() {
    const headers = [...document.querySelectorAll('div[layout="column"][show-gt-sm].font-size-14-imp.ng-binding')]
      .filter(el => el.getClientRects().length && el.textContent.includes(' - '));
    return headers.length > 0 && headers.every(el => el.textContent.trim().split(' - ').pop().trim() === 'Pharmacist');
  }
  function orderHeading(panel) {
    const headings = [...panel.querySelectorAll('h4')].filter(el =>
      el.getClientRects().length && /^\s*Order Details\b/i.test(el.textContent));
    return headings.length === 1 ? headings[0] : null;
  }
  const readOrderNumber = heading =>
    heading?.textContent.match(/^\s*Order Details\s*\(\s*([OE][0-9]+)\s*\)\s*$/i)?.[1].toUpperCase() || '';
  function reviewAllowed(heading) {
    const mode = window.ArcusDispensingMode;
    if (!mode?.isOpen()) return true;
    const number = readOrderNumber(heading);
    return !!number && mode.reviewOrder?.() === number;
  }
  const inpatientVisit = /\bI48-\d{2}-\d{6}\b/i;
  function isInpatientPanel(panel, banner) {
    return inpatientVisit.test(banner?.textContent || '') ||
      [...panel.querySelectorAll('td.md-cell')].some(cell =>
        cell.getClientRects().length && /^\s*DISCHARGE\s+MEDICATION\s*$/i.test(cell.textContent));
  }
  function isCurrent(state) {
    if (!hasExtensionContext() || !pharmacistRoleEnabled() || active !== state || !location.hash.startsWith(route) || !state.panel.isConnected || !state.panel.getClientRects().length) return false;
    const heading = orderHeading(state.panel);
    const banner = state.panel.querySelector('patient-emr-banner');
    return !!heading && reviewAllowed(heading) && !isInpatientPanel(state.panel, banner) &&
      (banner?.textContent || '') + '|' + heading.textContent === state.signature;
  }
  function clear() {
    if (!active) return;
    clearTimeout(active.retry);
    active.medicationChecks?.forEach(({checkbox}) => checkbox?.remove());
    active.panel.querySelectorAll('.bkn-opd-tag').forEach(el => el.remove());
    releaseQueueLayout(active);
    active.historyToggle?.remove();
    active.arrow?.remove();
    active.inline?.remove(); active.overlay?.remove(); active = null;
  }
  function orderMedicineCells(state) {
    return medicationRows(state.panel).flatMap(({row, code, name}) => {
      const cell = row.querySelector('td[id^="showMonographname"]');
      return cell ? [{cell, code, name, key:(code || name?.toLowerCase() || '').replace(/\s+/g, ' ').trim()}] : [];
    });
  }
  function updateMedicationTags(state) {
    if (!state.tags) return;
    const cells = orderMedicineCells(state);
    for (const {cell, key} of cells) {
      const tags = state.tags.get(key);
      const labels = [];
      if (tags?.rm) labels.push('RM');
      // A drug code alone cannot distinguish different regimens on the same order.
      if (tags?.adjusted && cells.filter(item => item.key === key).length === 1) labels.push('🟡 ปรับขนาดยา');
      const existing = [...cell.querySelectorAll(':scope > .bkn-opd-tag')];
      if (existing.length === labels.length && existing.every((el, i) => el.dataset.label === labels[i])) continue;
      existing.forEach(el => el.remove());
      for (const label of labels) {
        const badge = document.createElement('span');
        badge.className = 'bkn-opd-tag';
        badge.dataset.label = label;
        badge.setAttribute('role', 'img');
        badge.setAttribute('aria-label', label === 'RM' ? 'RM: พบในประวัติการใช้ยา' : 'ปรับขนาดยา');
        cell.append(badge);
      }
    }
    const currentCells = new Set(cells.map(({cell}) => cell));
    state.panel.querySelectorAll('.bkn-opd-tag').forEach(el => {
      if (!currentCells.has(el.parentElement)) el.remove();
    });
  }
  function medicationRows(panel) {
    const statusColumn = [...panel.querySelectorAll('#ordertable thead th')]
      .find(th => th.textContent.trim().toLowerCase() === 'status')?.cellIndex;
    return [...panel.querySelectorAll('#ordertable tbody > tr[ng-repeat-start]')]
      .filter(row => row.getAttribute('ng-repeat-start').includes('selecteddispense.patientorderitems')
        && row.cells[4] && !row.classList.contains('cancel-order') && row.getClientRects().length)
      .map(row => ({
        row,
        code:row.querySelector('td[id^="showMonographcode"]')?.textContent.trim(),
        name:row.cells[2]?.textContent.trim(),
        allocated:row.cells[statusColumn]?.textContent.trim() === 'Allocated',
      }))
      .filter(({code, name}) => code || name);
  }
  function updateMedicationChecks(state, heading) {
    const orderNumber = readOrderNumber(heading);
    state.checkOrderNumber = orderNumber;
    state.logButton.hidden = !orderNumber;
    const rows = orderNumber ? medicationRows(state.panel) : [];
    const checks = state.medicationChecks || [];
    const unchanged = checks.length === rows.length && rows.every(({row, allocated}, i) =>
      checks[i].row === row
      && (allocated ? checks[i].checkbox?.parentElement === row.cells[4] : !checks[i].checkbox)
      && checks[i].signature === row.textContent.trim().replace(/\s+/g, ' '));
    if (unchanged) return;

    checks.forEach(({checkbox}) => checkbox?.remove());
    medicationCheckError(state, '');
    state.medicationChecks = rows.map(({row, code, name, allocated}) => {
      // Keep the saved snapshot and row indexes stable across status changes.
      const signature = row.textContent.trim().replace(/\s+/g, ' ');
      if (!allocated) return {row, signature, code, name};
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.disabled = true;
      checkbox.className = 'bkn-med-check';
      checkbox.title = 'ตรวจสอบยารายการนี้';
      checkbox.setAttribute('aria-label', 'ตรวจสอบยา ' + [code, name].filter(Boolean).join(' '));
      checkbox.addEventListener('click', event => event.stopPropagation());
      checkbox.addEventListener('change', event => {
        event.stopPropagation();
        if (!isCurrent(state)) { queue(); return; }
        updateMedicationChecks(state, heading);
        const index = state.medicationChecks.findIndex(entry => entry.checkbox === checkbox);
        if (index !== -1) void saveMedicationCheck(state, index, checkbox.checked);
      });
      row.cells[4].append(checkbox);
      return {row, checkbox, signature, code, name};
    });
    state.savedChecks = null;
    void loadMedicationChecks(state);
  }
  function medicationCheckError(state, message) {
    const status = state.inline.querySelector('.bkn-med-check-status');
    status.textContent = message;
    status.hidden = !message;
  }
  async function medicationCheckDigest(values) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(values)));
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  }
  async function postMedicationCheck(body) {
    const response = await window.BKNData.serverFetch('/api/opd-medication-check', {
      method:'POST', headers:{'Content-Type':'application/json'}, body,
    });
    return response?.ok ? response.json : null;
  }
  async function requestMedicationCheck(body) {
    const data = await postMedicationCheck(body);
    return Array.isArray(data?.checkedRows) ? data : null;
  }
  function medicationOrderKey(state) {
    return medicationCheckDigest([
      state.arcusHeaders.orguid || state.context.organisationuid || '',
      state.context.patientuid, state.context.patientvisituid, state.checkOrderNumber,
    ]);
  }
  function showSavedMedicationChecks(checks, saved) {
    const checkedRows = new Set(saved.checkedRows);
    checks.forEach(({checkbox}, index) => {
      if (!checkbox) return;
      checkbox.checked = checkedRows.has(index);
      checkbox.disabled = false;
    });
  }
  async function loadMedicationChecks(state) {
    const checks = state.medicationChecks;
    if (!checks?.some(({checkbox}) => checkbox)) return;
    if (!state.context) return;
    const current = () => isCurrent(state) && state.medicationChecks === checks;
    try {
      const orderKey = await medicationOrderKey(state);
      const extraColumns = [...state.panel.querySelectorAll('#ordertable thead th')]
        .filter(th => /administration instruction|comments/i.test(th.textContent)).map(th => th.cellIndex);
      const snapshot = await medicationCheckDigest(checks.map(({row}) =>
        [1, 2, 3, 4, ...extraColumns].map(i => row.cells[i]?.textContent.trim().replace(/\s+/g, ' ') || '')));
      if (!current()) return;
      const key = {orderKey, snapshot, orderNumber:state.checkOrderNumber,
        medicines:checks.map(({code, name}) => ({code:(code || '').slice(0, 80), name:(name || '').slice(0, 240)}))};
      const saved = await requestMedicationCheck(key).catch(() => null);
      if (!current()) return;
      state.savedChecks = {key, saved:saved || {checkedRows:[], storedSnapshot:null}};
      showSavedMedicationChecks(checks, state.savedChecks.saved);
    } catch (_) {
      if (current()) medicationCheckError(state, 'โหลดสถานะการตรวจสอบไม่สำเร็จ');
    }
  }
  async function saveMedicationCheck(state, row, checked) {
    const checks = state.medicationChecks;
    const previous = state.savedChecks;
    if (!previous) return;
    const checkbox = checks[row].checkbox;
    checkbox.checked = previous.saved.checkedRows.includes(row);
    const pharmacistName = state.pharmacistName;
    if (!pharmacistName) {
      medicationCheckError(state, 'ไม่พบชื่อเภสัชกรที่เข้าสู่ระบบ');
      return;
    }
    medicationCheckError(state, '');
    checkbox.disabled = true;
    const saved = await requestMedicationCheck({
      ...previous.key, storedSnapshot:previous.saved.storedSnapshot, row, checked, pharmacistName,
    }).catch(() => null);
    if (!isCurrent(state) || state.medicationChecks !== checks) return;
    checkbox.disabled = false;
    if (saved) {
      const confirmed = new Set(previous.saved.checkedRows);
      checkbox.checked = saved.checkedRows.includes(row);
      if (checkbox.checked) confirmed.add(row);
      else confirmed.delete(row);
      previous.saved.checkedRows = [...confirmed];
      previous.saved.storedSnapshot = saved.storedSnapshot;
    } else {
      medicationCheckError(state, 'บันทึกการตรวจสอบไม่สำเร็จ');
    }
  }
  async function openMedicationLog(state) {
    if (!isCurrent(state) || !state.context || !state.checkOrderNumber) return;
    const dialog = state.inline.querySelector('.bkn-check-log');
    if (dialog.open) return;
    const status = dialog.querySelector('[role="status"]');
    const table = dialog.querySelector('table');
    const rows = table.tBodies[0];
    const request = state.logRequest = Symbol();
    const orderNumber = state.checkOrderNumber;
    dialog.querySelector('h2').textContent = 'Log · ' + orderNumber;
    status.textContent = 'กำลังโหลด…';
    table.hidden = true;
    rows.replaceChildren();
    dialog.showModal();

    try {
      const orderKey = await medicationOrderKey(state);
      if (!isCurrent(state) || !dialog.open || state.logRequest !== request) return;
      const data = await postMedicationCheck({action:'log', orderKey, orderNumber});
      if (!isCurrent(state) || !dialog.open || state.logRequest !== request) return;
      if (!Array.isArray(data?.checks)) throw Error('Invalid check log response');
      const format = new Intl.DateTimeFormat('th-TH', {
        timeZone:'Asia/Bangkok', dateStyle:'short', timeStyle:'medium',
      });
      for (const check of data.checks) {
        const row = rows.insertRow();
        const timestamp = check.checkedAt ? new Date(check.checkedAt) : null;
        row.insertCell().textContent = check.medicine || 'รายการ ' + check.row;
        row.insertCell().textContent = timestamp && Number.isFinite(timestamp.getTime()) ? format.format(timestamp) : '—';
        row.insertCell().textContent = check.pharmacistName || '—';
      }
      table.hidden = !data.checks.length;
      status.textContent = data.checks.length ? '' : 'ยังไม่มีรายการยาที่ตรวจสอบแล้ว';
    } catch (_) {
      if (isCurrent(state) && dialog.open && state.logRequest === request) {
        status.textContent = 'โหลดประวัติการตรวจสอบไม่สำเร็จ';
      }
    }
  }
  function sendView(state) {
    if (!state.ready) return;
    state.frame.contentWindow.postMessage({
      type:'BKN_OPD_VIEW', nonce:state.nonce, history:state.view === 'history',
    }, new URL(state.frame.src).origin);
  }
  function mountPharmacistNote(state) {
    if (!state.ready || !state.noteFrame.contentWindow) return;
    const index = Array.from(window.frames).indexOf(state.noteFrame.contentWindow);
    if (index < 0) return;
    state.frame.contentWindow.postMessage({
      type:'BKN_OPD_MOUNT_NOTE', nonce:state.nonce, index,
    }, new URL(state.frame.src).origin);
  }
  function setStyle(element, key, value) {
    if (element.style.getPropertyValue(key) !== value) element.style.setProperty(key, value);
  }

  function releaseQueueLayout(state) {
    if (!state.queueHost) return;
    state.queueHost.removeAttribute('data-history-stacked');
    state.queueHost.style.removeProperty('--bkn-queue-max-width');
    state.queueHost.style.removeProperty('--bkn-history-dock-offset');
    state.queueHost = null;
  }

  function positionHistory(state) {
    const queueHost = document.getElementById('bkn-dispensing-mode');
    if (queueHost !== state.queueHost) releaseQueueLayout(state);
    state.queueHost = queueHost;
    state.overlay.classList.toggle('bkn-history-beside-queue', !!queueHost);
    if (queueHost) {
      const panelLeft = Math.floor(state.panel.getBoundingClientRect().left);
      setStyle(queueHost, '--bkn-queue-max-width', panelLeft >= 148 ? `${panelLeft - 16}px` : '100vw');
      const bounds = queueHost.getBoundingClientRect();
      const available = panelLeft - bounds.right - 16;
      const stacked = state.view === 'history' && available < 220;
      const dockHeight = Math.round((innerHeight - bounds.top - 12) * .43);
      const stackedOffset = dockHeight + 20;
      setStyle(queueHost, '--bkn-history-dock-offset', `${stackedOffset}px`);
      if (queueHost.hasAttribute('data-history-stacked') !== stacked) queueHost.toggleAttribute('data-history-stacked', stacked);
      setStyle(state.overlay, '--bkn-history-left', `${stacked ? bounds.left : bounds.right + 8}px`);
      setStyle(state.overlay, '--bkn-history-top', `${stacked ? innerHeight - dockHeight - 12 : bounds.top}px`);
      setStyle(state.overlay, '--bkn-history-width', `${Math.floor(stacked ? bounds.width : Math.min(480, Math.max(0, available)))}px`);
      state.overlay.classList.toggle('bkn-history-compact', false);
      return;
    }
    const gap = Math.floor(state.panel.getBoundingClientRect().left) - 24;
    const width = Math.max(0, Math.min(540, gap));
    setStyle(state.overlay, '--bkn-history-width', width + 'px');
    state.overlay.classList.toggle('bkn-history-compact', gap < 320);
  }
  function sendHistoryHover(state) {
    if (!state.ready) return;
    const medicine = state.historyHover;
    state.frame.contentWindow.postMessage({
      type:'BKN_OPD_HISTORY_HOVER', nonce:state.nonce, requestId:state.historyRequestId,
      medicine:medicine ? {code:medicine.code || '', name:medicine.name || ''} : null,
    }, new URL(state.frame.src).origin);
  }
  function setHistoryHover(state, cell) {
    const hover = cell && orderMedicineCells(state).find(item => item.cell === cell);
    if (state.historyHover?.cell === hover?.cell) return;
    state.historyHover = hover;
    state.historyTarget = null;
    state.historyRequestId++;
    state.arrow.hidden = true;
    sendHistoryHover(state);
  }
  function drawHistoryArrow(state) {
    const cell = state.historyHover?.cell;
    const target = state.historyTarget;
    if (state.view !== 'history' || state.overlay.inert || !cell?.getClientRects().length || !target) {
      state.arrow.hidden = true;
      return;
    }
    const frame = state.frame.getBoundingClientRect();
    const rect = cell.getBoundingClientRect();
    const left = frame.left + target.left;
    const right = frame.left + target.right;
    const top = frame.top + target.top;
    const bottom = frame.top + target.bottom;
    const sourceY = (rect.top + rect.bottom) / 2;
    const targetY = (top + bottom) / 2;
    if (sourceY < 0 || sourceY > innerHeight || targetY < 0 || targetY > innerHeight) {
      state.arrow.hidden = true;
      return;
    }
    let x, y = sourceY, endX, endY = targetY;
    if (right < rect.left) {
      x = rect.left;
      endX = right;
    } else if (left > rect.right) {
      x = rect.right;
      endX = left;
    } else if (top > rect.bottom || bottom < rect.top) {
      x = (rect.left + rect.right) / 2;
      endX = (left + right) / 2;
      y = top > rect.bottom ? rect.bottom : rect.top;
      endY = top > rect.bottom ? top : bottom;
    } else {
      state.arrow.hidden = true;
      return;
    }
    const dx = endX - x;
    const dy = endY - y;
    const styles = {
      left:x + 'px', top:y + 'px', width:Math.hypot(dx, dy) + 'px',
      transform:'rotate(' + Math.atan2(dy, dx) + 'rad)',
    };
    for (const [name, value] of Object.entries(styles)) {
      if (state.arrow.style[name] !== value) state.arrow.style[name] = value;
    }
    state.arrow.hidden = false;
  }
  function syncOverlayLayer(state) {
    if (!state?.view) return;
    const foreground = [...document.querySelectorAll(
      'md-dialog, md-backdrop.md-dialog-backdrop, dialog[open], [role="alertdialog"], .md-open-menu-container.md-active, .md-select-menu-container.md-active'
    )].some(el => !state.overlay.contains(el) && el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
    if (state.overlay.inert === foreground) return;
    state.overlay.inert = foreground;
    if (foreground) setHistoryHover(state, null);
  }
  function setOpen(state, open, view = state.view || 'review', focus = true) {
    if (!isCurrent(state)) { clear(); queue(); return; }
    state.view = open ? view : null;
    setHistoryHover(state, null);
    positionHistory(state);
    state.overlay.hidden = !open;
    syncOverlayLayer(state);
    state.overlay.classList.toggle('bkn-history-float', state.view === 'history');
    state.toggle.setAttribute('aria-expanded', String(state.view === 'review'));
    state.historyToggle.setAttribute('aria-expanded', String(state.view === 'history'));
    if (state.view === 'history') state.overlay.querySelector('header').prepend(state.historyToggle);
    else state.toggle.before(state.historyToggle);
    state.overlay.querySelector('header strong').textContent =
      state.view === 'history' ? (state.hn ? 'HN ' + state.hn : '') :
        'ตรวจสอบยา / ประวัติการใช้ยา' + (state.hn ? ' — HN ' + state.hn : '');
    sendView(state);
    if (!focus || state.overlay.inert) return;
    if (open) state.close.focus();
    else (view === 'history' ? state.historyToggle : state.toggle).focus();
  }
  function placeReview(inline, body, anchor) {
    if (anchor) {
      if (inline.nextElementSibling !== anchor) anchor.before(inline);
    } else if (inline.parentElement !== body || body.lastElementChild !== inline) {
      body.append(inline);
    }
  }
  function create(panel, body, anchor, signature) {
    clear();
    const inline = document.createElement('section');
    inline.id = 'bkn-opd-clinical';
    inline.innerHTML = `<style>
      #bkn-opd-clinical{margin:10px 0;padding:12px;border:1px solid #a7dfc2;border-radius:8px;background:#f0fdf5;color:#164734;font:13px/1.5 Tahoma,sans-serif}
      #bkn-opd-clinical .bkn-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#bkn-opd-clinical .bkn-head strong{flex:1}
      #ordertable td:has(> .bkn-med-check){white-space:nowrap}
      #ordertable .bkn-med-check{appearance:auto;display:inline-block;accent-color:#18754e;cursor:pointer;width:16px;height:16px;margin:0 0 0 5px;vertical-align:middle}
      #ordertable tr:has(> td > .bkn-med-check:checked),#ordertable tr:has(> td > .bkn-med-check:checked)>td{background-color:#e1f5e9!important}
      #bkn-opd-clinical .bkn-med-check-status{font-weight:600;margin:6px 0}
      #bkn-opd-clinical .bkn-check-log{padding:0;border:1px solid #8bbca4;border-radius:8px;background:white;color:#164734;width:min(600px,calc(100vw - 32px));max-height:70vh;box-shadow:0 10px 32px #102b3440}
      #bkn-opd-clinical .bkn-check-log::backdrop{background:#14251e55}
      #bkn-opd-clinical .bkn-check-log header{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 14px;background:#e8f7ee}
      #bkn-opd-clinical .bkn-check-log h2{margin:0;font:600 15px Tahoma,sans-serif}
      #bkn-opd-clinical .bkn-check-log table{width:100%;border-collapse:collapse;text-align:left}
      #bkn-opd-clinical .bkn-check-log th,#bkn-opd-clinical .bkn-check-log td{padding:8px 12px;border-bottom:1px solid #dcebe2;vertical-align:top;overflow-wrap:anywhere}
      #bkn-opd-clinical .bkn-check-log [role="status"]{margin:12px}
      #bkn-opd-clinical .bkn-check-log [role="status"]:empty{display:none}
      #bkn-opd-clinical button,#bkn-opd-overlay button{cursor:pointer;padding:6px 10px;border:1px solid #9bcbb3;border-radius:5px;background:white;color:#164734;font:inherit}
      #bkn-opd-clinical .bkn-columns{display:grid;grid-template-columns:minmax(0,2fr) repeat(2,minmax(0,1fr));gap:12px}#bkn-opd-clinical article{white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0;padding:8px;background:white;border-left:3px solid #67b88e}#bkn-opd-clinical time{font-size:11px;color:#526e62;display:block}
      #bkn-opd-overlay{position:fixed;inset:72px 12px 12px 12px;z-index:10050;display:flex;flex-direction:column;background:#fff;border:1px solid #8bbca4;border-radius:9px;box-shadow:0 12px 40px #102b3440}#bkn-opd-overlay[hidden]{display:none}#bkn-opd-overlay header{padding:8px 12px;display:flex;align-items:center;gap:12px;background:#e8f7ee;color:#164734;font:14px Tahoma,sans-serif}#bkn-opd-overlay header strong{flex:1}#bkn-opd-overlay iframe{flex:1;width:100%;border:0;min-height:0}
      #bkn-opd-clinical .bkn-head button{white-space:nowrap}
      #bkn-opd-clinical .bkn-review-actions{display:inline-flex;gap:8px}
      #bkn-opd-clinical .bkn-note-frame{display:block;width:100%;height:58px;border:0;margin:8px 0 4px}
      #bkn-opd-overlay.bkn-history-float{inset:112px auto 12px 12px;width:var(--bkn-history-width);overflow:hidden}
      #bkn-opd-overlay.bkn-history-float.bkn-history-compact{inset:auto 12px 12px auto;width:min(440px,calc(100vw - 24px));height:45vh}
      #bkn-opd-overlay.bkn-history-beside-queue{left:var(--bkn-history-left)}
      #bkn-opd-overlay.bkn-history-beside-queue.bkn-history-float{inset:var(--bkn-history-top) auto 12px var(--bkn-history-left);width:var(--bkn-history-width)}
      #bkn-opd-overlay[inert],#bkn-opd-overlay[inert]+#bkn-opd-arrow{visibility:hidden}
      #ordertable .bkn-opd-tag{display:inline-block;vertical-align:baseline;margin-inline-start:4px;padding:0 4px;border-radius:4px;background:#fff4cf;color:#604000;font:600 11px/1.5 Tahoma,sans-serif;white-space:nowrap;text-decoration:none}
      #ordertable .bkn-opd-tag::before{content:attr(data-label)}
      #ordertable .bkn-opd-tag[data-label="RM"]{background:#194bd4;color:#fff}
      #bkn-opd-arrow{position:fixed;height:2px;background:#12618f;z-index:10051;pointer-events:none;transform-origin:left center}
      #bkn-opd-arrow::after{content:'';position:absolute;right:0;top:50%;width:8px;height:8px;border:solid #12618f;border-width:2px 2px 0 0;transform:translateY(-50%) rotate(45deg)}
      @media(max-width:800px){#bkn-opd-clinical .bkn-columns{grid-template-columns:1fr}}
      @media print{#bkn-opd-clinical,#bkn-opd-overlay,#bkn-opd-history-toggle,#bkn-opd-arrow,#ordertable .bkn-med-check{display:none!important}}
      #bkn-opd-clinical .bkn-labs{container-type:inline-size;margin-top:12px;border-top:1px solid #bed5df;padding-top:10px;color:#173e55}
      #bkn-opd-clinical .bkn-labs h3{font:600 14px Tahoma,sans-serif;margin:0 0 8px}#bkn-opd-clinical .bkn-lab-panels{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
      #bkn-opd-clinical .bkn-lab-panel{min-width:0;background:#fff;border:1px solid #cbdfe9;border-radius:5px;max-height:380px;overflow:auto}#bkn-opd-clinical .bkn-lab-panel header{background:#eef6fa;padding:7px 9px;position:sticky;top:0;display:flex;justify-content:space-between;gap:8px}#bkn-opd-clinical .bkn-labs table{width:100%;table-layout:fixed;border-collapse:collapse;font:12px/1.5 Tahoma,sans-serif}#bkn-opd-clinical .bkn-labs th,#bkn-opd-clinical .bkn-labs td{padding:5px 8px;text-align:left;border-bottom:1px solid #edf2f5;overflow-wrap:anywhere}#bkn-opd-clinical .bkn-labs th{color:#587381;font-weight:400}#bkn-opd-clinical .bkn-lab-H{color:#a02728;background:#fff1f0}#bkn-opd-clinical .bkn-lab-L{color:#225a9b;background:#eff6ff}#bkn-opd-clinical .bkn-lab-value{font-weight:600;white-space:pre-wrap}
      #bkn-opd-clinical .bkn-labs th:first-child{width:45%}#bkn-opd-clinical .bkn-labs th:nth-child(2){width:35%}#bkn-opd-clinical .bkn-labs th:last-child{width:20%}
      @container(max-width:1100px){#bkn-opd-clinical .bkn-lab-panels{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @container(max-width:800px){#bkn-opd-clinical .bkn-lab-panels{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @container(max-width:520px){#bkn-opd-clinical .bkn-lab-panels{grid-template-columns:minmax(0,1fr)}}
    </style><div class="bkn-head"><strong>สรุปข้อมูลประกอบการตรวจสอบยา</strong><button type="button" aria-expanded="false">ตรวจสอบยา / ประวัติการใช้ยา</button><button type="button" class="bkn-retry">โหลดใหม่</button><button type="button" class="bkn-log-button" aria-haspopup="dialog" disabled hidden>Log</button></div><p class="bkn-med-check-status" role="status" hidden></p><div class="bkn-data" role="status">กำลังโหลดข้อมูลการตรวจครั้งนี้…</div><section class="bkn-labs" aria-label="Today Lab result"><h3>Today Lab result</h3><div class="bkn-lab-content" role="status">Loading lab results…</div></section><dialog class="bkn-check-log" aria-labelledby="bkn-check-log-title"><header><h2 id="bkn-check-log-title">Log</h2><form method="dialog"><button type="submit" aria-label="ปิด" autofocus>×</button></form></header><p role="status"></p><table hidden><thead><tr><th scope="col">Medicine</th><th scope="col">Checked time</th><th scope="col">Pharmacist</th></tr></thead><tbody></tbody></table></dialog>`;
    placeReview(inline, body, anchor);
    const overlay = document.createElement('section');
    overlay.id = 'bkn-opd-overlay'; overlay.hidden = true;
    overlay.setAttribute('role', 'region'); overlay.setAttribute('aria-label','ตรวจสอบรายการยา');
    overlay.innerHTML = '<header><strong>ตรวจสอบยา / ประวัติการใช้ยา</strong><button type="button">ปิด</button></header>';
    const frame = document.createElement('iframe'); frame.title = 'OPD medication review';
    frame.allow = 'microphone';
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,'0')).join('');
    frame.src = sheetUrl + '#opdEmbed=' + nonce;
    const noteFrame = document.createElement('iframe');
    noteFrame.className = 'bkn-note-frame';
    noteFrame.title = 'บันทึกเภสัชกร';
    noteFrame.allow = 'microphone';
    noteFrame.src = noteUrl + '#opdNote=' + nonce;
    const historyToggle = document.createElement('button');
    historyToggle.id = 'bkn-opd-history-toggle';
    historyToggle.type = 'button';
    historyToggle.textContent = 'ประวัติการใช้ยา →';
    historyToggle.setAttribute('aria-expanded', 'true');
    historyToggle.setAttribute('aria-controls', overlay.id);
    const arrow = document.createElement('span');
    arrow.id = 'bkn-opd-arrow';
    arrow.hidden = true;
    arrow.setAttribute('aria-hidden', 'true');
    overlay.append(frame); document.body.append(overlay, arrow);
    const toggle = inline.querySelector('.bkn-head button');
    const reviewActions = document.createElement('span');
    reviewActions.className = 'bkn-review-actions';
    toggle.before(reviewActions);
    reviewActions.append(toggle);
    const state = active = {panel, signature, inline, overlay, frame, nonce, context:null, ready:false, attempts:0,
      historyToggle, arrow, noteFrame, historyRequestId:0,
      toggle, close:overlay.querySelector('button'),
      logButton:inline.querySelector('.bkn-log-button')};
    noteFrame.addEventListener('load', () => {
      if (isCurrent(state)) mountPharmacistNote(state);
    });
    inline.querySelector('.bkn-data').before(noteFrame);
    state.toggle.addEventListener('click', () => setOpen(state, state.view !== 'review', 'review'));
    historyToggle.addEventListener('click', () => setOpen(state, state.view !== 'history', 'history'));
    state.close.addEventListener('click', () => setOpen(state, false));
    inline.querySelector('.bkn-retry').addEventListener('click', () => { clear(); queue(); });
    state.logButton.addEventListener('click', () => { void openMedicationLog(state); });
    setOpen(state, true, 'history', false);
    void loadContext(state);
  }
  async function loadContext(state) {
    if (!isCurrent(state)) { queue(); return; }
    try {
      const page = await window.MedicationJourney?.extractAngularContextFromPage?.();
      if (!isCurrent(state)) { queue(); return; }
      const selected = page?._raw?.dispensePanel;
      if (inpatientVisit.test(selected?.visitId || '')) {
        clear();
        active = {panel:state.panel, signature:state.signature, inpatient:true};
        return;
      }
      const hdr = page?._raw?.arcusHdrs || {};
      if (!selected?.patientuid || !selected?.patientvisituid || !hdr['incus-token']) throw Error('context');
      // Only the selected details panel supplies identity; no root/tap fallback.
      state.context = {...page.userCtx, ...page.stateParams, ...selected, incusToken:hdr['incus-token'], mode:'opd',
        arcusOrderNumber:readOrderNumber(orderHeading(state.panel))};
      const user = page._raw.UserContext;
      state.pharmacistName = String(user?.DisplayName || user?.displayName || page.userCtx?.pharmacistName || '').trim().slice(0, 160);
      state.arcusHeaders = hdr;
      state.logButton.disabled = false;
      void loadMedicationChecks(state);
      state.hn = selected.hn;
      state.overlay.querySelector('header strong').textContent =
        state.view === 'history' ? (state.hn ? 'HN ' + state.hn : '') :
          'ตรวจสอบยา / ประวัติการใช้ยา' + (state.hn ? ' — HN ' + state.hn : '');
      deliver(state);
      void loadLabs(state, hdr);
    } catch (_) {
      if (!isCurrent(state)) { queue(); return; }
      if (++state.attempts < 10) state.retry = setTimeout(() => loadContext(state), 1000);
      else state.inline.querySelector('.bkn-data').textContent = 'ยังอ่านข้อมูลผู้ป่วยไม่ได้ กรุณาปิดและเปิด Details ใหม่ หรือกดโหลดใหม่';
    }
  }
  function requestArcus(state, message) {
    return new Promise(resolve => {
      if (!isCurrent(state)) { resolve({ok:false}); return; }
      try {
        chrome.runtime.sendMessage(message, response => {
          if (!hasExtensionContext()) { resolve({ok:false}); return; }
          const error = chrome.runtime.lastError;
          resolve(error ? {ok:false} : response);
        });
      } catch (_) {
        hasExtensionContext();
        resolve({ok:false});
      }
    });
  }
  async function collectResearchContext(message) {
    const panel=[...document.querySelectorAll(selector)].find(el=>el.getClientRects().length&&readOrderNumber(orderHeading(el))===message.orderNumber);
    if(!panel)return {ok:false};
    const heading=orderHeading(panel);
    const orderNumber=readOrderNumber(heading);
    const cutoff=BKNOpdResearchContext.indexTime(panel.querySelector("#orderdetailtable tbody tr td:last-child")?.textContent);
    if(!orderNumber||cutoff===null||cutoff!==message.cutoff)return {ok:false};
    // Wait for the existing portal session to resolve the selected patient's
    // visit. A different or closed panel must never supply research context.
    const deadline=Date.now()+10000;
    while(Date.now()<deadline&&(!active?.context||active.panel!==panel)){
      if(!panel.isConnected||readOrderNumber(orderHeading(panel))!==orderNumber)return {ok:false};
      await new Promise(resolve=>setTimeout(resolve,200));
    }
    const state=active;
    if(!state?.context||state.panel!==panel||!isCurrent(state)||readOrderNumber(orderHeading(panel))!==orderNumber)return {ok:false};
    const request=message=>requestArcus(state,message);
    const data=message.type==="BKN_RESEARCH_EPISODE"
      ? await (state.researchEpisode ||= BKNOpdResearchContext.loadEpisode(state.context,state.arcusHeaders,request,cutoff,orderNumber).catch(()=>null))
      : await (state.researchContext ||= BKNOpdResearchContext.load(state.context,state.arcusHeaders,request,cutoff).catch(()=>null));
    if(!isCurrent(state)||readOrderNumber(orderHeading(panel))!==orderNumber)return {ok:false};
    return {ok:!!data,data};
  }
  chrome.runtime.onMessage.addListener((message,sender,reply)=>{
    if(!["BKN_RESEARCH_CONTEXT","BKN_RESEARCH_EPISODE"].includes(message?.type)||sender.id!==chrome.runtime.id)return false;
    collectResearchContext(message).then(reply,()=>reply({ok:false}));
    return true;
  });
  async function loadLabs(state, headers) {
    try {
      const reports = await BKNOpdLabs.load(state.context, headers, message => requestArcus(state, message));
      if (!isCurrent(state)) return;
      const host = state.inline.querySelector('.bkn-lab-content');
      if (!reports.length) { host.textContent = 'No lab results reported today (Bangkok time).'; return; }
      const time = value => new Date(value).toLocaleTimeString('th-TH',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'});
      host.innerHTML = '<div class="bkn-lab-panels">'+reports.map(report => `<div class="bkn-lab-panel"><header><b>${escape(report.name)}</b><time>${escape(time(report.at))}</time></header><table><thead><tr><th>Test</th><th>Result</th><th>Unit</th></tr></thead><tbody>${report.rows.map(row => `<tr class="bkn-lab-${escape(row.flag)}"><td>${escape(row.name)}</td><td class="bkn-lab-value" title="${escape(row.comment)}">${escape(row.value)}${row.flag ? ' ('+row.flag+')' : ''}</td><td>${escape(row.unit)}</td></tr>`).join('')}</tbody></table></div>`).join('')+'</div>';
    } catch (error) {
      if (isCurrent(state)) state.inline.querySelector('.bkn-lab-content').textContent = error.message || 'Unable to load lab results. Click Reload.';
    }
  }
  function deliver(state) {
    if (!isCurrent(state) || !state.context || !state.ready) return;
    state.frame.contentWindow.postMessage({type:'BKN_OPD_CONTEXT',nonce:state.nonce,context:state.context}, new URL(state.frame.src).origin);
  }
  async function loadCcHpi(state, visits) {
    const departments = new Map();
    const pairs = [];
    for (const visit of visits) {
      if (!visit.visitUid || !visit.departmentUid) continue;
      const key = visit.visitUid + '/' + visit.departmentUid;
      if (departments.has(key)) continue;
      departments.set(key, visit.department);
      pairs.push(visit);
    }
    if (!pairs.length) return null;
    const headers = {'content-type':'application/json;charset=UTF-8',appname:'ARCUSAIR',utcoffset:'420',hasanonymouspermission:'false'};
    for (const key of ['incus-token','departmentuid','orguid','parentorguid','roleuid','useruid']) {
      if (state.arcusHeaders[key]) headers[key] = state.arcusHeaders[key];
    }
    const patientuid = state.context.patientuid;
    const response = await requestArcus(state, {
      type:'BKN_SERVER_PROXY', url:location.origin + '/emr/cchpi/getlist', method:'POST', headers,
      body:{patientuid, patientvisituid:pairs.map(v => v.visitUid), departmentuid:pairs.map(v => v.departmentUid)},
    });
    if (!response?.ok || !Array.isArray(response.json?.cchpis)) return null;
    return response.json.cchpis.flatMap(entry => {
      const key = entry.patientvisituid + '/' + entry.departmentuid;
      if (entry.patientuid !== patientuid || !departments.has(key) || entry.statusflag === 'D') return [];
      const complaints = (entry.cchpis || []).map(item => String(item.chiefcomplaint || '').trim()).filter(Boolean);
      const hpi = String(entry.presentillness || '').trim();
      const at = entry.createdat || entry.modifiedat;
      return at && (complaints.length || hpi) ? [{at, department:departments.get(key), complaints, hpi}] : [];
    }).sort((a, b) => new Date(b.at) - new Date(a.at));
  }
  function renderSummary(state, data) {
    const d = data || {};
    const date = value => { const dt = new Date(value); return Number.isNaN(dt.getTime()) ? '' : dt.toLocaleString('th-TH'); };
    const bangkok = {timeZone:'Asia/Bangkok'};
    const today = new Date().toLocaleDateString('th-TH', bangkok);
    const ccHpi = rows => Array.isArray(rows)
      ? rows.filter(row => new Date(row.at).toLocaleDateString('th-TH', bangkok) === today).map(row => {
        const cc = row.complaints.length ? `<div><b>CC</b> ${escape(row.complaints.join('\n'))}</div>` : '';
        const hpi = row.hpi ? `<div><b>HPI</b> ${escape(row.hpi)}</div>` : '';
        return `<article><b>${escape(row.department)}</b><time>${escape(new Date(row.at).toLocaleString('th-TH', bangkok))}</time>${cc}${hpi}</article>`;
      }).join('') || '<p>ไม่มีข้อมูล CC/HPI วันนี้</p>'
      : '<p>ไม่สามารถโหลด CC/HPI ได้</p>';
    const visits = (Array.isArray(d.visits) ? d.visits : []).filter(v => v.isCurrent).map(v => `<article><b>${escape(v.department)}</b><time>${escape(date(v.date))}</time>${escape(v.provider)}\n${escape(v.complaint)}</article>`).join('');
    const noAppointmentMessage = 'ไม่มีนัดติดตามอาการ แต่ถ้าพบอาการผิดปรกติหรืออาการแย่ลง แนะนำให้กลับมาพบแพทย์เพื่อตรวจเพิ่มเติม';
    const appointments = (d.appointmentText || '').split('\n')
      .map(line => line.trim()).filter(line => line && line !== noAppointmentMessage)
      .map(line => {
        const [time, details] = line.split('\t');
        return details === undefined
          ? `<p>${escape(time)}</p>`
          : `<article><time>${escape(time)}</time>${escape(details)}</article>`;
      }).join('');
    const hasCcHpi = Array.isArray(d.currentCcHpi);
    state.inline.querySelector('.bkn-data').innerHTML = `<div class="bkn-columns"><div><b>Current CC/HPI</b><div class="bkn-cc-hpi">${hasCcHpi ? ccHpi(d.currentCcHpi) : '<p>กำลังโหลด CC/HPI…</p>'}</div></div><div><b>สรุปการตรวจครั้งนี้</b>${visits || '<p>ไม่มีข้อมูลสรุปการตรวจ</p>'}</div><div><b>นัดหมายครั้งถัดไป</b>${appointments || '<p>No appointment data</p>'}</div></div>`;
    if (!hasCcHpi) {
      const host = state.inline.querySelector('.bkn-cc-hpi');
      void loadCcHpi(state, Array.isArray(d.visits) ? d.visits : []).catch(() => null).then(rows => {
        if (isCurrent(state) && host.isConnected) host.innerHTML = ccHpi(rows);
      });
    }
  }
  window.addEventListener('message', event => {
    const state = active;
    if (!state?.frame || event.source !== state.frame.contentWindow || event.origin !== new URL(state.frame.src).origin || event.data?.nonce !== state.nonce) return;
    if (!isCurrent(state)) { clear(); queue(); return; }
    if (event.data.type === 'BKN_OPD_STATUS' && typeof event.data.text === 'string' && event.data.text.includes('❌')) state.inline.querySelector('.bkn-data').textContent = event.data.text;
    if (event.data.type === 'BKN_OPD_READY') {
      state.ready = true;
      sendView(state);
      if (state.historyHover) sendHistoryHover(state);
      mountPharmacistNote(state);
      deliver(state);
    }
    if (event.data.type === 'BKN_OPD_SUMMARY' && state.context) renderSummary(state, event.data.data);
    if (event.data.type === 'BKN_OPD_TAGS' && state.context && Array.isArray(event.data.tags)) {
      state.tags = new Map();
      for (const {key, rm, adjusted} of event.data.tags) {
        const prev = state.tags.get(key);
        state.tags.set(key, {rm:rm === true, adjusted:adjusted === true && (prev?.adjusted ?? true)});
      }
      updateMedicationTags(state);
    }
    if (event.data.type === 'BKN_OPD_HISTORY_TARGET' && state.historyHover &&
        event.data.requestId === state.historyRequestId) {
      const target = event.data.target;
      state.historyTarget = target && [target.left, target.right, target.top, target.bottom].every(Number.isFinite) ? target : null;
      drawHistoryArrow(state);
    }
    if (event.data.type === 'BKN_OPD_CLOSE' && state.view && !state.overlay.inert) setOpen(state, false);
  }, {signal:listeners.signal});
  document.addEventListener('pointerover', event => {
    const state = active;
    if (state?.view !== 'history' || state.overlay.inert || event.pointerType === 'touch') return;
    const cell = event.target.closest?.('#ordertable td[id^="showMonographname"]');
    if (cell && state.panel.contains(cell) && state.historyHover?.cell !== cell && isCurrent(state)) {
      setHistoryHover(state, cell);
    }
  }, {signal:listeners.signal});
  document.addEventListener('pointerout', event => {
    const cell = active?.historyHover?.cell;
    if (cell?.contains(event.target) && !cell.contains(event.relatedTarget)) setHistoryHover(active, null);
  }, {signal:listeners.signal});
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !active?.view) return;
    syncOverlayLayer(active);
    if (!active.overlay.inert) setOpen(active, false);
  }, {capture:true, signal:listeners.signal});
  function sync() {
    scheduled = null;
    if (!hasExtensionContext() || !pharmacistRoleEnabled()) { clear(); return; }
    if (!location.hash.startsWith(route)) { clear(); return; }
    const panels = [...document.querySelectorAll(selector)]
      .filter(panel => panel.getClientRects().length && orderHeading(panel));
    if (panels.length !== 1) { clear(); return; }
    const [panel] = panels;
    const heading = orderHeading(panel);
    if (!reviewAllowed(heading)) { clear(); return; }
    const body = panel.querySelector(':scope > div.ng-isolate-scope.flex-initial') || heading.parentElement;
    const headings = [...body.querySelectorAll('h4')];
    const anchor = headings.find(el => el.textContent.trim() === 'Patient Tracking') || headings.find(el =>
      (el.getAttribute('ng-if') || '').replace(/\s/g, '') === 'vm.otherorders.length>0' ||
      el.textContent.trim() === 'Other Orders');
    const banner = panel.querySelector('patient-emr-banner');
    if (isInpatientPanel(panel, banner)) { clear(); return; }
    const signature = (banner?.textContent || '') + '|' + heading.textContent;
    if (active?.panel === panel && active.signature === signature) {
      if (active.inpatient) return;
      placeReview(active.inline, body, anchor);
      updateMedicationChecks(active, heading);
      updateMedicationTags(active);
      positionHistory(active);
      if (active.historyHover && !active.historyHover.cell.getClientRects().length) setHistoryHover(active, null);
      return;
    }
    create(panel, body, anchor, signature);
    updateMedicationChecks(active, heading);
  }
  function queue() { if (hasExtensionContext() && !scheduled) scheduled = setTimeout(sync, 200); }
  const observer = new MutationObserver(records => {
    syncOverlayLayer(active);
    if (records.some(record => record.attributeName !== 'open' && record.attributeName !== 'hidden')) queue();
  });
  observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','style','open','hidden']});
  window.addEventListener('hashchange',queue,{signal:listeners.signal});
  window.addEventListener('bkn-dispensing-mode-change',queue,{signal:listeners.signal});
  window.addEventListener('resize',queue,{signal:listeners.signal});
  window.addEventListener('scroll',() => {
    if (active?.historyHover) drawHistoryArrow(active);
  },{capture:true,signal:listeners.signal});
  window.addEventListener('popstate',queue,{signal:listeners.signal});
  queue();
})();
