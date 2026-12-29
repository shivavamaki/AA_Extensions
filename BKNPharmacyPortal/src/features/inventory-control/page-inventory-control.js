'use strict';

(() => {
  const data = window.BKNInventoryData;
  const $ = id => document.getElementById(id);
  const {STORES, LEGACY_STORE, NARCOTIC_CODES, PSYCHOTROPIC_CODES, TOP_PICKS} = window.BKNInventoryConfig;
  const presetCodes = new Set([...NARCOTIC_CODES, ...PSYCHOTROPIC_CODES]);
  const drugGroups = [
    {id: 'narcotic', name: 'Narcotic', codes: new Set(NARCOTIC_CODES)},
    {id: 'psychotropic', name: 'Psychotropic', codes: new Set(PSYCHOTROPIC_CODES)},
    {id: 'non-group', name: 'Non group'},
  ];
  const openGroups = new Set(['narcotic']);
  const removedNonGroup = new Set();
  const selectedDrugs = new Set();
  const selectedLines = new Set();
  let catalog = [];
  let catalogMatches = [];
  let mappings = {};
  let drugs = [];
  let ledger = [];
  let rows = [];
  let currentOrder = '';
  let currentMovementId = '';
  let busy = false;
  let ready = false;
  let serverSupportsStores = false;
  let loaded = false;
  let loadedStore = null;
  let syncTimes = [];
  let storeBins = {};
  let loadError = '';
  let orderTimer, staffTimer;
  const scanDelay = 220;
  const orderPattern = /^[IOE][0-9]{10}$/;
  const staffIdPattern = /^[0-9]{6}$/;

  const timeFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok', day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  const dateFormat = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit'});

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function glyph(icon) {
    const node = element('span', 'pixel-glyph');
    node.dataset.icon = icon;
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function medicineImage(drug) {
    if (!drug.image) return glyph('pill');
    const link = element('a', 'medicine-image');
    link.href = drug.image.replace('?size=512', '');
    link.target = '_blank';
    link.rel = 'noopener';
    link.title = 'Open medicine photo';
    const img = element('img');
    img.src = drug.image;
    img.alt = drug.name;
    img.loading = 'lazy';
    img.addEventListener('error', () => link.replaceWith(glyph('pill')), {once: true});
    link.append(img);
    const showPreview = () => {
      hidePhoto();
      const preview = element('div', 'medicine-zoom');
      preview.id = 'medicine-zoom';
      const photo = element('img');
      photo.src = drug.image;
      photo.alt = drug.name;
      preview.append(photo, element('span', '', drug.name));
      document.body.append(preview);
      const rect = link.getBoundingClientRect();
      const width = preview.offsetWidth, height = preview.offsetHeight;
      preview.style.left = `${Math.max(8, Math.min(rect.right + 12, innerWidth - width - 8))}px`;
      preview.style.top = `${Math.max(8, Math.min(rect.top, innerHeight - height - 8))}px`;
    };
    link.addEventListener('mouseenter', showPreview);
    link.addEventListener('mouseleave', hidePhoto);
    link.addEventListener('focus', showPreview);
    link.addEventListener('blur', hidePhoto);
    return link;
  }

  function hidePhoto() { $('medicine-zoom')?.remove(); }
  window.addEventListener('scroll', hidePhoto, true);

  function inSignoff(row) {
    return currentMovementId ? row.id === currentMovementId : Boolean(currentOrder && row.orderNumber === currentOrder);
  }

  function pendingRows() {
    return rows.filter(row => row.signable && !row.assignment && inSignoff(row));
  }

  function formatTime(value) {
    return timeFormat.format(new Date(value));
  }

  function connection(title, message, type = '') {
    $('connection-title').textContent = title;
    $('connection-message').textContent = message;
    $('connection-status').className = 'demo-notice ' + type;
  }

  function feedback(message = '', type = '') {
    const box = $('signoff-feedback');
    box.textContent = message;
    box.className = ('feedback ' + type).trim();
    box.hidden = !message;
  }

  function updateControls() {
    const pending = pendingRows();
    const allDrugs = drugs.length > 0 && selectedDrugs.size === drugs.length;
    const allLines = pending.length > 0 && selectedLines.size === pending.length;
    $('drug-count').textContent = selectedDrugs.size + '/' + drugs.length;
    $('toggle-drugs').textContent = allDrugs ? 'Clear selection' : 'Select all';
    $('toggle-drugs').disabled = busy || !drugs.length;
    $('select-narcotic').disabled = busy || !ready;
    $('select-psychotropic').disabled = busy || !ready;
    for (const group of drugGroups) {
      const members = groupMembers(group);
      const count = members.filter(drug => selectedDrugs.has(drug.code)).length;
      const button = $('select-' + group.id);
      if (button) {
        const state = count === 0 ? 'false' : count === members.length ? 'true' : 'mixed';
        button.setAttribute('aria-pressed', state);
        button.classList.toggle('primary', state === 'true');
        button.textContent = `${state === 'true' ? '✓ ' : state === 'mixed' ? '− ' : ''}${group.name} (${count}/${members.length || group.codes.size})`;
      }
      const label = $('group-count-' + group.id);
      if (label) label.textContent = `${count}/${members.length} selected`;
    }
    $('toggle-lines').textContent = allLines ? 'Clear selection' : 'Select all pending';
    $('toggle-lines').disabled = busy || !pending.length;
    $('order-number').disabled = busy || !loaded;
    $('find-order').disabled = busy || !loaded;
    $('all-orders').disabled = busy || !loaded;
    $('next-order').disabled = busy || !loaded;
    $('focus-scanner').disabled = busy || !loaded;
    $('refresh-ledger').disabled = busy || !ready || !serverSupportsStores || !selectedDrugs.size || !$('store-select').value;
    $('refresh-ledger').textContent = busy ? 'Loading…' : loaded ? 'Refresh' : 'Load ledger';
    $('refresh-ledger').title = loaded && syncTimes.length
      ? 'Fetch recent movements and missing dates. Use Full reload for older corrections.'
      : '';
    $('reload-ledger').hidden = !loaded || !syncTimes.length;
    $('reload-ledger').disabled = busy;
    $('date-from').disabled = busy;
    $('date-to').disabled = busy;
    $('store-select').disabled = busy || !ready;
    $('staff-name').disabled = busy || !pending.length;
    $('sign-off').textContent = busy ? 'Please wait…' : 'Sign off (' + selectedLines.size + ' ' + (selectedLines.size === 1 ? 'movement' : 'movements') + ')';
    const staff = $('staff-name').value.trim();
    const validStaff = staff && (!/^\d+$/.test(staff) || staffIdPattern.test(staff));
    $('sign-off').disabled = busy || !loaded || !!loadError || (!currentMovementId && !currentOrder) ||
      $('order-number').value.trim() !== currentOrder || $('order-number').getAttribute('aria-invalid') === 'true' ||
      !selectedLines.size || !validStaff;
    $('staff-hint').textContent = staff && /^\d+$/.test(staff) && !staffIdPattern.test(staff)
      ? 'Technician ID must contain exactly 6 digits.'
      : 'A 6-digit technician ID saves automatically. For a typed name, select Sign off.';
    $('catalog-search').disabled = busy || !ready;
    $('clear-drug-search').disabled = busy || !ready;
    for (const button of $('top-picks').querySelectorAll('button')) {
      const selected = selectedDrugs.has(button.dataset.code);
      button.setAttribute('aria-pressed', String(selected));
      button.disabled = busy || !ready || !catalog.some(drug => drug.code === button.dataset.code);
    }
    const balanceParams = new URLSearchParams({store: $('store-select').value});
    for (const code of selectedDrugs) balanceParams.append('drug', code);
    $('balance-checker-link').href = 'page-inventory-balance.html?' + balanceParams.toString();
    document.querySelectorAll('#drug-list input, #drug-list button, #signoff-lines input, .order-link, #catalog-results button').forEach(control => { control.disabled = busy; });
    document.querySelector('.ledger-panel').setAttribute('aria-busy', String(busy));
  }

  function updateTrackedDrugs() {
    drugs = catalog.filter(drug => presetCodes.has(drug.code) || selectedDrugs.has(drug.code) || (mappings[drug.code] && !removedNonGroup.has(drug.code)))
      .map(drug => ({...drug, itemMasterUid: mappings[drug.code] || ''}));
    const available = new Set(drugs.map(drug => drug.code));
    for (const code of selectedDrugs) if (!available.has(code)) selectedDrugs.delete(code);
  }

  function selectPreset(codes, name) {
    const available = new Set(catalog.map(drug => drug.code));
    const members = codes.filter(code => available.has(code));
    const selected = members.length > 0 && members.every(code => selectedDrugs.has(code));
    for (const code of members) {
      if (selected) selectedDrugs.delete(code);
      else selectedDrugs.add(code);
    }
    if (!selected) openGroups.add(name.toLowerCase());
    updateTrackedDrugs();
    renderDrugs();
    renderCatalog(false);
    invalidateLedger();
    if (!selected) {
      const list = $('drug-list');
      const section = $('drug-group-' + name.toLowerCase());
      if (section) list.scrollTop += section.getBoundingClientRect().top - list.getBoundingClientRect().top;
    }
    const missing = codes.filter(code => !available.has(code));
    searchFeedback(missing.length ? 'Missing catalog codes: ' + missing.join(', ') : `${name} group ${selected ? 'cleared' : 'selected'} · ${selectedDrugs.size} medicines selected.`, missing.length ? 'error' : 'success');
  }
  function selectNarcoticGroup() { selectPreset(NARCOTIC_CODES, 'Narcotic'); }

  function searchFeedback(message, type = '') {
    $('link-feedback').textContent = message;
    $('link-feedback').className = ('scan-hint ' + type).trim();
  }

  function renderCatalog(showMessage = true) {
    const term = $('catalog-search').value.trim().toLowerCase();
    const words = term.split(/\s+/);
    function rank(drug) {
      const code = drug.code.toLowerCase(), name = drug.name.toLowerCase();
      if (code === term) return 0;
      if (code.startsWith(term)) return 1;
      if (name.startsWith(term)) return 2;
      return 3;
    }
    catalogMatches = term ? catalog.filter(drug => {
      const text = (drug.code + ' ' + drug.name).toLowerCase();
      return words.every(word => text.includes(word));
    }).sort((a, b) => rank(a) - rank(b)) : [];
    const fragment = document.createDocumentFragment();
    const visible = catalogMatches.slice(0, 20);
    for (const drug of visible) {
      const result = element('div', 'catalog-result');
      const info = element('div', 'drug-info');
      info.append(element('strong', '', drug.name), element('span', 'drug-code', [drug.code, drug.unit].filter(Boolean).join(' · ')));
      result.append(medicineImage(drug), info);
      if (selectedDrugs.has(drug.code)) {
        result.append(element('span', 'added-label', '✓ Added'));
      } else {
        const add = element('button', 'inventory-button small primary', 'Add');
        add.type = 'button';
        add.disabled = busy || !ready;
        add.setAttribute('aria-label', 'Add ' + drug.name + ' (' + drug.code + ')');
        add.addEventListener('click', () => addMedicine(drug));
        result.append(add);
      }
      fragment.append(result);
    }
    const results = $('catalog-results');
    results.replaceChildren(fragment);
    results.hidden = !visible.length;
    $('clear-drug-search').hidden = !term;
    if (showMessage) {
      if (!term) searchFeedback('Search by medicine name or code, then select Add.');
      else if (!visible.length) searchFeedback('No medicine found. Try a different name or item code.');
      else searchFeedback(catalogMatches.length > visible.length ? `Showing ${visible.length} of ${catalogMatches.length} matches. Refine your search for more.` : `${catalogMatches.length} ${catalogMatches.length === 1 ? 'match' : 'matches'}. Select Add or press Enter on an exact code.`);
    }
  }

  function initTopPicks() {
    for (const pick of TOP_PICKS) {
      const button = element('button', 'top-pick');
      button.type = 'button';
      button.dataset.code = pick.code;
      button.setAttribute('aria-pressed', 'false');
      button.append(element('span', 'top-pick-mark', '✓'));
      const info = element('span', 'top-pick-info');
      info.append(element('strong', '', pick.name), element('span', 'drug-code', pick.code));
      button.append(info);
      button.addEventListener('click', () => {
        const drug = catalog.find(item => item.code === pick.code);
        if (!drug || busy || !ready) return;
        if (selectedDrugs.has(drug.code)) {
          selectedDrugs.delete(drug.code);
          renderDrugs();
          renderCatalog(false);
          invalidateLedger();
          searchFeedback(drug.name + ' deselected.');
        } else addMedicine(drug);
      });
      $('top-picks').append(button);
    }
  }

  function groupMembers(group) {
    return drugs.filter(drug => group.codes ? group.codes.has(drug.code) : !presetCodes.has(drug.code));
  }

  async function saveRemovedNonGroup() {
    await window.chrome?.storage?.local?.set({inventoryRemovedNonGroup: [...removedNonGroup]});
  }

  async function removeNonGroupDrug(drug) {
    if (busy || presetCodes.has(drug.code)) return;
    selectedDrugs.delete(drug.code);
    removedNonGroup.add(drug.code);
    updateTrackedDrugs();
    renderDrugs();
    renderCatalog(false);
    invalidateLedger();
    try {
      await saveRemovedNonGroup();
      searchFeedback('Removed ' + drug.name + ' from this list.');
    } catch (error) {
      searchFeedback('Removed for this session. Unable to save the list preference.', 'error');
    }
  }

  function renderDrugs() {
    const fragment = document.createDocumentFragment();
    for (const group of drugGroups) {
      const section = element('details', 'drug-group');
      section.id = 'drug-group-' + group.id;
      section.open = openGroups.has(group.id);
      section.addEventListener('toggle', () => {
        if (!section.isConnected) return;
        if (section.open) openGroups.add(group.id);
        else openGroups.delete(group.id);
      });
      const summary = element('summary', 'drug-group-heading', group.name);
      const count = element('span', 'group-count');
      count.id = 'group-count-' + group.id;
      summary.append(count);
      const grid = element('div', 'drug-group-grid');
      const members = groupMembers(group);
      for (const drug of members) {
        const card = element('div', 'drug-option');
        const check = element('input');
        check.type = 'checkbox';
        check.checked = selectedDrugs.has(drug.code);
        check.value = drug.code;
        check.id = 'tracked-drug-' + drugs.indexOf(drug);
        const info = element('label', 'drug-info');
        info.htmlFor = check.id;
        info.append(element('strong', '', drug.name), element('span', 'drug-code', drug.code));
        card.append(check, medicineImage(drug), info);
        if (!group.codes) {
          const remove = element('button', 'inventory-button small remove-drug', 'Remove');
          remove.type = 'button';
          remove.setAttribute('aria-label', 'Remove ' + drug.name + ' from Non group');
          remove.addEventListener('click', () => removeNonGroupDrug(drug));
          card.append(remove);
        }
        check.addEventListener('change', () => {
          if (check.checked) selectedDrugs.add(drug.code);
          else selectedDrugs.delete(drug.code);
          renderCatalog(false);
          invalidateLedger();
        });
        grid.append(card);
      }
      if (!members.length) grid.append(element('p', 'drug-empty', 'No medicines in this group.'));
      section.append(summary, grid);
      fragment.append(section);
    }
    $('drug-list').replaceChildren(fragment);
    updateControls();
  }

  function renderLedger() {
    hidePhoto();
    const fragment = document.createDocumentFragment();
    for (const row of rows) {
      const tr = element('tr', 'ledger-movement');
      tr.tabIndex = 0;
      tr.classList.toggle('movement-selected', row.id === currentMovementId);
      tr.addEventListener('click', event => {
        if (event.target.closest('a')) event.preventDefault();
        openLedgerMovement(row);
      });
      tr.addEventListener('keydown', event => { if (event.target === tr && ['Enter', ' '].includes(event.key)) { event.preventDefault(); openLedgerMovement(row); } });
      const order = element('td');
      if (row.signable && !row.assignment) {
        const alert = element('span', 'pending-alert', '⚠️');
        alert.title = 'Pending sign-off';
        alert.setAttribute('aria-label', 'Pending sign-off');
        order.append(alert);
      }
      if (row.orderNumber) {
        order.append(element('span', 'order-link', row.orderNumber));
      } else {
        order.append(element('span', 'order-unlinked', row.orderNumbers?.join(', ') || '—'));
      }
      if (row.reference) order.append(element('span', 'cell-detail drug-code', row.reference));
      order.append(element('span', 'cell-detail', formatTime(row.recordedAt)));

      const drug = element('td');
      const detail = element('div', 'row-drug');
      const info = element('div', 'line-info');
      info.append(element('span', 'medicine-name', row.drugName), element('span', 'drug-code', row.drugCode));
      if (row.batchId) info.append(element('span', 'cell-detail', 'Batch ' + row.batchId));
      const bin = data.storeBinLabel(storeBins[row.drugCode]);
      const binTag = element('span', 'store-bin-tag', bin.text);
      binTag.title = bin.title;
      info.append(binTag);
      detail.append(medicineImage(row), info);
      drug.append(detail);

      const movement = element('td');
      movement.append(element('span', 'movement-label ' + (row.quantity < 0 ? 'outgoing' : 'incoming'), row.movementLabel));
      const quantity = element('td', 'qty-cell');
      quantity.append(element('span', 'quantity ' + (row.quantity < 0 ? 'outgoing' : 'incoming'), (row.quantity > 0 ? '+' : '') + row.quantity), element('span', 'cell-detail', row.unit));
      const balance = element('td', 'qty-cell');
      if (Number.isFinite(row.stockInHand)) {
        balance.append(element('span', 'quantity', row.stockInHand.toLocaleString('en-US', {maximumFractionDigits: 12})));
      } else {
        balance.append(element('span', 'cell-detail', '—'));
        balance.title = 'Opening stock unavailable from ArcusAir';
      }

      const status = element('td');
      if (row.assignment) {
        status.append(element('span', 'line-status signed', 'Signed'), element('span', 'cell-detail', row.assignment.staffName), element('span', 'cell-detail', formatTime(row.assignment.signedAt)));
      } else if (row.signoffMismatch) {
        status.append(element('span', 'line-status', 'Review sign-off'), element('span', 'cell-detail', 'Movement differs from saved sign-off'));
      } else if (row.identityAmbiguous) {
        status.append(element('span', 'line-status', 'Review movement'), element('span', 'cell-detail', 'Shared source identity'));
      } else if (row.signable) {
        status.append(element('span', 'line-status', 'Pending'));
      } else {
        status.append(element('span', 'cell-detail', row.orderNumbers?.length > 1 ? 'Multiple orders' : row.orderNumber ? 'Movement only' : 'No linked order'));
      }
      tr.append(order, drug, movement, quantity, balance, status);
      fragment.append(tr);
    }
    $('ledger-rows').replaceChildren(fragment);
    const storeLabel = loadedStore ? `${loadedStore.code} · ${loadedStore.name}` : $('store-select').selectedOptions[0]?.textContent || 'Select a store';
    $('ledger-scope').textContent = (currentMovementId ? 'All movements · one selected' : currentOrder ? 'Order ' + currentOrder : 'All movements') + ' · ' + storeLabel;
    const sync = $('ledger-sync');
    sync.textContent = syncTimes.length
      ? 'Last synced ' + formatTime(Math.max(...syncTimes.map(item => Date.parse(item.time)))) + ' (Bangkok)'
      : loaded ? 'Restart the updated pharmacy server to save ledger movements.' : '';
    sync.title = syncTimes.map(item => item.name + ' · ' + formatTime(item.time)).join('\n');
    $('entry-count').textContent = rows.length;
    $('pending-count').textContent = rows.filter(row => row.signable && !row.assignment).length;
    $('signed-count').textContent = rows.filter(row => row.assignment).length;
    $('ledger-empty').hidden = rows.length > 0;
    $('ledger-empty').textContent = loadError || (busy ? 'Loading stock movements…' : !selectedDrugs.size ? 'Add medicines to load their ledger.' : !loaded ? 'Choose dates and load the stock ledger.' : currentOrder ? 'No stock movements match this order and selected medicines.' : 'No stock movements found for this selection.');
  }

  function renderSignoff() {
    const movement = ledger.find(row => row.id === currentMovementId);
    $('signoff-empty').hidden = !!(currentOrder || movement);
    $('signoff-form').hidden = !(currentOrder || movement);
    $('active-order-label').textContent = currentOrder ? 'Order number' : 'Movement reference';
    $('active-order-number').textContent = currentOrder || movement?.reference || movement?.movementLabel || '';
    $('active-store').textContent = loadedStore ? `${loadedStore.code} · ${loadedStore.name}` : '';
    const fragment = document.createDocumentFragment();
    for (const row of rows.filter(item => inSignoff(item) && (item.signable || item.assignment))) {
      const line = element(row.assignment ? 'div' : 'label', 'signoff-line');
      if (row.assignment) {
        line.append(glyph('clipboard'));
      } else {
        const check = element('input');
        check.type = 'checkbox';
        check.checked = selectedLines.has(row.id);
        check.addEventListener('change', () => {
          if (check.checked) selectedLines.add(row.id);
          else selectedLines.delete(row.id);
          updateControls();
        });
        line.append(check);
      }
      const info = element('span', 'line-info');
      info.append(element('strong', '', row.drugName), element('span', '', `${row.movementLabel} · ${row.quantity > 0 ? '+' : ''}${row.quantity} ${row.unit}`),
        element('span', '', [row.reference, row.batchId && 'Batch ' + row.batchId].filter(Boolean).join(' · ')));
      if (row.assignment) {
        info.append(element('span', 'signed-by', 'Signed by ' + row.assignment.staffName), element('span', '', formatTime(row.assignment.signedAt)));
      }
      line.append(info);
      fragment.append(line);
    }
    if (rows.some(row => inSignoff(row) && row.signoffMismatch)) {
      fragment.append(element('p', 'feedback error', 'Check the preparation log. A saved sign-off differs from the current movement and is locked for review.'));
    }
    if (!fragment.childNodes.length) fragment.append(element('p', 'ledger-empty', 'No movements available to sign for this selection.'));
    $('signoff-lines').replaceChildren(fragment);
  }

  function render() {
    rows = currentOrder && !currentMovementId
      ? ledger.filter(row => row.orderNumber === currentOrder || row.orderNumbers?.includes(currentOrder))
      : [...ledger];
    renderLedger();
    renderSignoff();
    updateControls();
  }

  function invalidateLedger() {
    ledger = [];
    loaded = false;
    loadedStore = null;
    syncTimes = [];
    storeBins = {};
    loadError = '';
    clearOrder();
    feedback();
    render();
  }

  async function refreshLedger(full = false) {
    if (busy || !ready || !serverSupportsStores || !selectedDrugs.size) return;
    const from = $('date-from').value, to = $('date-to').value;
    if (!from || !to || from > to || from > dateFormat.format(new Date())) {
      loadError = 'Choose a valid date range starting today or earlier.';
      connection('Invalid dates', loadError, 'error');
      render();
      return;
    }
    const order = currentOrder;
    loadError = '';
    busy = true;
    render();
    try {
      const storeCode = $('store-select').value;
      connection('Loading', 'Checking your ArcusAir pharmacy store…');
      const stores = await data.listStores();
      const store = stores.find(item => item.code === storeCode);
      if (!store) throw Error(`Store ${storeCode} is unavailable to your ArcusAir login.`);
      const missing = drugs.filter(drug => selectedDrugs.has(drug.code) && !drug.itemMasterUid);
      const failures = [];
      for (let offset = 0; offset < missing.length; offset += 4) {
        connection('Linking medicines', `Resolving item master UIDs (${Math.min(offset + 4, missing.length)}/${missing.length})…`);
        const batch = missing.slice(offset, offset + 4);
        const results = await Promise.allSettled(batch.map(drug => data.linkDrug(drug.code)));
        results.forEach((result, index) => {
          const drug = batch[index];
          if (result.status === 'fulfilled') mappings[drug.code] = result.value.mappings[drug.code];
          else failures.push(`${drug.name}: ${result.reason?.message || 'Lookup failed'}`);
        });
      }
      updateTrackedDrugs();
      renderDrugs();
      if (failures.length) throw Error(`${failures.length} medicine link(s) failed. ${failures.join(' · ')}`);
      const selected = drugs.filter(drug => selectedDrugs.has(drug.code));
      connection('Loading ledger', `Fetching stock movements for ${store.code}…`);
      let times;
      const movements = await data.getLedger({
        drugs: selected, from, to, store, full,
        onSync: value => { times = value; },
        onProgress: (done, total) => {
          connection('Loading ledger', `${store.code} · ${done}/${total} medicines loaded`);
        },
      });
      const bins = await data.getStoreBins({store, drugs: selected, onProgress: (done, total) => {
        connection('Loading store bins', `${store.code} · ${done}/${total} medicine locations checked`);
      }});
      clearOrder();
      feedback();
      ledger = movements;
      syncTimes = times;
      storeBins = bins.records;
      loadedStore = store;
      loaded = true;
      openGroups.clear();
      renderDrugs();
      currentOrder = order;
      $('order-number').value = order;
      if (order) for (const row of ledger) if (row.orderNumber === order && row.signable && !row.assignment) selectedLines.add(row.id);
      connection('Connected', `${store.code} · ${store.name}. Sign-offs are shared on the pharmacy server.${bins.warning ? ' ' + bins.warning : ''}`, 'connected');
    } catch (error) {
      loadError = error.message;
      connection('Ledger unavailable', error.message, 'error');
    } finally {
      busy = false;
      render();
    }
    if (loaded) focusScanner();
  }

  function focusScanner() {
    $('order-number').focus();
    $('order-number').select();
  }

  function clearScanTimers() {
    clearTimeout(orderTimer);
    clearTimeout(staffTimer);
  }

  function clearOrder() {
    clearScanTimers();
    currentOrder = '';
    currentMovementId = '';
    selectedLines.clear();
    $('order-number').value = '';
    orderError();
    $('staff-name').value = '';
  }

  function orderError(message = '') {
    $('order-number').setAttribute('aria-invalid', String(Boolean(message)));
    if ($('order-error').textContent !== message) $('order-error').textContent = message;
  }

  function validateOrder(order, complete) {
    if (!order) return complete ? 'Scan or type an order number.' : '';
    if (/[\u0E00-\u0E7F]/.test(order)) return 'Switch to the English keyboard and re-enter the order number.';
    if (!/^[IOE]/.test(order)) return 'Start the order number with I, O or E.';
    if (/[^0-9]/.test(order.slice(1))) return 'Use digits only after the first letter.';
    if (order.length > 11 || (complete && !orderPattern.test(order))) return 'Enter exactly 10 digits after the letter.';
    return '';
  }

  function openLedgerOrder(orderNumber) {
    if (busy || !loaded) return;
    clearOrder();
    currentOrder = orderNumber;
    $('order-number').value = orderNumber;
    feedback();
    if (currentOrder) for (const row of ledger) if (row.orderNumber === currentOrder && row.signable && !row.assignment) selectedLines.add(row.id);
    render();
    if (selectedLines.size && !$('staff-name').disabled) {
      $('staff-name').focus();
    } else {
      if (orderNumber && !rows.length) {
        orderError('Order not found in this ledger. Check the number, store, dates and selected medicines.');
      } else if (orderNumber) {
        feedback('No pending preparation movements for this order.', 'error');
      }
      focusScanner();
    }
  }

  function openLedgerMovement(row) {
    if (busy || !loaded) return;
    clearOrder();
    currentMovementId = row.id;
    currentOrder = row.orderNumber;
    $('order-number').value = currentOrder;
    feedback();
    if (row.signable && !row.assignment) selectedLines.add(row.id);
    render();
    if (selectedLines.size) $('staff-name').focus();
  }

  $('order-form').addEventListener('submit', event => {
    event.preventDefault();
    clearTimeout(orderTimer);
    if (busy || !loaded) return;
    const order = $('order-number').value.trim().toUpperCase();
    const error = validateOrder(order, true);
    if (error) {
      orderError(error);
      updateControls();
      $('order-number').focus();
      return;
    }
    openLedgerOrder(order);
  });
  $('order-number').addEventListener('input', event => {
    clearTimeout(orderTimer);
    if (event.isComposing) return;
    const input = event.currentTarget;
    const upper = input.value.toUpperCase();
    if (input.value !== upper) {
      const {selectionStart, selectionEnd} = input;
      input.value = upper;
      input.setSelectionRange(selectionStart, selectionEnd);
    }
    const order = upper.trim();
    orderError(validateOrder(order, false));
    updateControls();
    if (busy || !loaded || !orderPattern.test(order)) return;
    orderTimer = setTimeout(() => {
      if (document.activeElement === input) $('order-form').requestSubmit();
    }, scanDelay);
  });
  $('order-number').addEventListener('blur', event => {
    clearTimeout(orderTimer);
    const order = event.currentTarget.value.trim();
    if (order && order !== currentOrder) orderError(validateOrder(order, true));
  });
  $('order-number').addEventListener('keydown', event => {
    if (event.key === 'Tab' && !event.isComposing && loaded && !busy && orderPattern.test($('order-number').value.trim())) {
      event.preventDefault();
      $('order-form').requestSubmit();
    }
  });
  $('all-orders').addEventListener('click', () => openLedgerOrder(''));
  $('next-order').addEventListener('click', () => openLedgerOrder(''));
  $('focus-scanner').addEventListener('click', focusScanner);
  $('refresh-ledger').addEventListener('click', () => refreshLedger());
  $('reload-ledger').addEventListener('click', () => refreshLedger(true));
  $('retry-connection').addEventListener('click', () => location.reload());
  $('date-from').addEventListener('change', invalidateLedger);
  $('date-to').addEventListener('change', invalidateLedger);
  $('store-select').addEventListener('change', () => {
    invalidateLedger();
    const storage = window.chrome?.storage?.local;
    if (storage) storage.set({inventoryStoreCode: $('store-select').value}).catch(() => {});
  });
  $('select-narcotic').addEventListener('click', selectNarcoticGroup);
  $('select-psychotropic').addEventListener('click', () => selectPreset(PSYCHOTROPIC_CODES, 'Psychotropic'));

  async function addMedicine(drug) {
    if (busy || !ready) return;
    const code = drug.code;
    if (selectedDrugs.has(code)) {
      searchFeedback(drug.name + ' is already selected.', 'success');
      return;
    }
    busy = true;
    searchFeedback(mappings[code] ? 'Adding ' + drug.name + '…' : 'Finding ' + drug.name + ' in ArcusAir Item Master…');
    updateControls();
    try {
      if (!mappings[code]) {
        const result = await data.linkDrug(code);
        mappings = result.mappings;
      }
      selectedDrugs.add(code);
      const restored = removedNonGroup.delete(code);
      const group = drugGroups.find(item => item.codes?.has(code)) || drugGroups[2];
      openGroups.add(group.id);
      updateTrackedDrugs();
      renderDrugs();
      invalidateLedger();
      $('catalog-search').value = '';
      renderCatalog(false);
      searchFeedback('Added ' + drug.name + '. Search another medicine or load the ledger.', 'success');
      if (restored) await saveRemovedNonGroup();
    } catch (error) {
      searchFeedback(error.message, 'error');
    } finally {
      busy = false;
      render();
      $('catalog-search').focus();
    }
  }

  $('catalog-search').addEventListener('input', () => renderCatalog());
  $('clear-drug-search').addEventListener('click', () => {
    $('catalog-search').value = '';
    renderCatalog();
    $('catalog-search').focus();
  });
  $('drug-search-form').addEventListener('submit', event => {
    event.preventDefault();
    const term = $('catalog-search').value.trim();
    const folded = catalogMatches.filter(drug => drug.code.toLowerCase() === term.toLowerCase());
    const exact = catalogMatches.find(drug => drug.code === term) || (folded.length === 1 ? folded[0] : null);
    if (exact || catalogMatches.length === 1) addMedicine(exact || catalogMatches[0]);
    else $('catalog-results').querySelector('button')?.focus();
  });

  $('toggle-drugs').addEventListener('click', () => {
    if (selectedDrugs.size === drugs.length) selectedDrugs.clear();
    else for (const drug of drugs) selectedDrugs.add(drug.code);
    renderDrugs();
    renderCatalog(false);
    invalidateLedger();
  });

  $('toggle-lines').addEventListener('click', () => {
    const pending = pendingRows();
    if (selectedLines.size === pending.length) selectedLines.clear();
    else for (const row of pending) selectedLines.add(row.id);
    renderSignoff();
    updateControls();
  });

  $('staff-name').addEventListener('input', event => {
    clearTimeout(staffTimer);
    updateControls();
    if (event.isComposing || !staffIdPattern.test($('staff-name').value.trim()) || $('sign-off').disabled) return;
    staffTimer = setTimeout(() => {
      if (document.activeElement === $('staff-name') && staffIdPattern.test($('staff-name').value.trim()) && !$('sign-off').disabled) {
        $('signoff-form').requestSubmit();
      }
    }, scanDelay);
  });
  $('staff-name').addEventListener('blur', () => clearTimeout(staffTimer));
  $('staff-name').addEventListener('keydown', event => {
    if (event.key === 'Tab' && !event.isComposing && staffIdPattern.test($('staff-name').value.trim()) && !$('sign-off').disabled) {
      event.preventDefault();
      clearTimeout(staffTimer);
      $('signoff-form').requestSubmit();
      return;
    }
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      clearTimeout(staffTimer);
      if (!$('sign-off').disabled) {
        if (staffIdPattern.test($('staff-name').value.trim())) $('signoff-form').requestSubmit();
        else $('sign-off').focus();
      }
    }
  });
  $('signoff-form').addEventListener('submit', async event => {
    event.preventDefault();
    clearScanTimers();
    if ($('sign-off').disabled) return;
    const staffName = $('staff-name').value.trim();
    const orderNumber = currentOrder;
    const selected = pendingRows().filter(row => selectedLines.has(row.id));
    let saved = false;
    busy = true;
    feedback();
    updateControls();
    try {
      const assignments = await data.signOff({orderNumber, rows: selected, staffName});
      for (const row of selected) row.assignment = assignments[row.id];
      clearOrder();
      saved = true;
      feedback('Signed ' + selected.length + ' stock movement(s) for ' + (orderNumber || selected[0].reference || selected[0].movementLabel) + '. ' + staffName + ' · ' + formatTime(selected[0].assignment.signedAt) + ' (Bangkok). Ready for the next movement.', 'success');
    } catch (error) {
      feedback('Sign-off failed. ' + error.message, 'error');
    } finally {
      busy = false;
      render();
    }
    if (saved) focusScanner();
    else $('staff-name').focus();
  });

  function initTheme() {
    const button = $('inventory-theme');
    const storage = window.chrome?.storage?.local;
    function apply(theme) {
      const dark = theme !== 'light';
      document.body.dataset.theme = dark ? 'dark' : 'light';
      button.setAttribute('aria-pressed', String(dark));
      button.firstElementChild.textContent = dark ? '☾' : '☀';
      button.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    }
    if (storage) storage.get('popupTheme').then(result => apply(result.popupTheme)).catch(() => {});
    button.addEventListener('click', () => {
      apply(document.body.dataset.theme === 'dark' ? 'light' : 'dark');
      if (storage) storage.set({ popupTheme: document.body.dataset.theme }).catch(() => {});
    });
  }

  async function init() {
    initTheme();
    initTopPicks();
    const today = dateFormat.format(new Date());
    $('date-from').value = $('date-to').value = today;
    $('store-select').replaceChildren(...STORES.map(store => new Option(`${store.code} · ${store.name}`, store.code)));
    const storage = window.chrome?.storage?.local;
    $('store-select').value = LEGACY_STORE.code;
    busy = true;
    updateControls();
    try {
      const [items, state] = await Promise.all([data.listDrugs(), data.readState(today, today)]);
      catalog = items;
      mappings = state.mappings;
      serverSupportsStores = !!(state.storeSelection && state.movementSignoff);
      ready = true;
      if (storage) {
        const preference = await storage.get(['inventoryStoreCode', 'inventoryRemovedNonGroup']);
        if (STORES.some(store => store.code === preference.inventoryStoreCode)) $('store-select').value = preference.inventoryStoreCode;
        if (Array.isArray(preference.inventoryRemovedNonGroup)) {
          for (const code of preference.inventoryRemovedNonGroup) if (!presetCodes.has(code)) removedNonGroup.add(code);
        }
      }
      selectNarcoticGroup();
      if (serverSupportsStores) connection('Pharmacy database ready', 'Narcotic group selected. Choose a pharmacy store and load the ledger.', 'connected');
      else {
        connection('Server update required', 'Restart the updated pharmacy server to enable movement sign-off.', 'error');
        $('retry-connection').hidden = false;
      }
    } catch (error) {
      loadError = error.message;
      connection('Connection unavailable', error.message, 'error');
      $('retry-connection').hidden = false;
    } finally {
      busy = false;
      render();
    }
    if (ready && !drugs.length) $('catalog-search').focus();
  }

  init();
})();
