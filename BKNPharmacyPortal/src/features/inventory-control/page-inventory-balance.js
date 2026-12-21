'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const data = window.BKNInventoryData;
  const {STORES, LEGACY_STORE, NARCOTIC_CODES, PSYCHOTROPIC_CODES} = window.BKNInventoryConfig;
  const groups = [
    {id: 'narcotic', name: 'Narcotic', codes: NARCOTIC_CODES},
    {id: 'psychotropic', name: 'Psychotropic', codes: PSYCHOTROPIC_CODES},
    {id: 'selected', name: 'Selected medicines'},
  ];
  const presetCodes = new Set([...NARCOTIC_CODES, ...PSYCHOTROPIC_CODES]);
  const params = new URLSearchParams(location.search);
  const selected = new Set(presetCodes);
  const catalog = new Map();
  const balances = new Map();
  let storeBins = {};
  const confirmations = new Map();
  const dateFormat = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit'});
  const timeFormat = new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'});
  let searchMatches = [];
  let ready = false;
  let busy = false;
  let loadedScope = null;
  let draftSnapshot = null;
  let submittedSnapshot = null;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function status(message, error = false) {
    $('balance-status-text').textContent = message;
    $('balance-status-text').classList.toggle('error', error);
  }

  function submissionFeedback(message = '', error = false) {
    const box = $('balance-submit-feedback');
    box.textContent = message;
    box.className = 'feedback ' + (error ? 'error' : 'success');
    box.hidden = !message;
  }

  function resetConfirmation() {
    confirmations.clear();
    draftSnapshot = submittedSnapshot = null;
    submissionFeedback();
  }

  function validChecker() {
    const name = $('balance-checked-by').value.trim();
    return Boolean(name && (!/^\d+$/.test(name) || /^\d{6}$/.test(name)));
  }

  function realCount(result) {
    if (!Number.isFinite(result?.quantity) || typeof result.realCount !== 'string' || !result.realCount.trim()) return null;
    const value = Number(result.realCount);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  function allConfirmed() {
    return loadedScope && selected.size > 0 && [...selected].every(code => confirmations.has(code) &&
      realCount(balances.get(code)) !== null);
  }

  function medicine(code) {
    return catalog.get(code) || {code, name: 'Medicine not in pharmacy database', unit: ''};
  }

  function medicineDetails(drug) {
    const wrapper = element('div', 'balance-drug');
    const icon = element('span', 'pixel-glyph');
    icon.dataset.icon = 'pill';
    icon.setAttribute('aria-hidden', 'true');
    if (drug.image) {
      const link = element('a', 'medicine-image');
      link.href = drug.image.replace('?size=512', '');
      link.target = '_blank';
      link.rel = 'noopener';
      const img = element('img');
      img.src = drug.image;
      img.alt = drug.name;
      img.loading = 'lazy';
      img.addEventListener('error', () => link.replaceWith(icon), {once: true});
      link.append(img);
      wrapper.append(link);
    } else wrapper.append(icon);
    const info = element('div', 'drug-info');
    info.append(element('strong', '', drug.name), element('span', 'drug-code', drug.code));
    const bin = data.storeBinLabel(storeBins[drug.code]);
    const binTag = element('span', 'store-bin-tag', bin.text);
    binTag.title = bin.title;
    info.append(binTag);
    wrapper.append(info);
    return wrapper;
  }

  function groupCodes(group) {
    const codes = group.codes || [...selected].filter(code => !presetCodes.has(code));
    return codes.filter(code => selected.has(code)).sort((a, b) =>
      data.compareStoreBins(storeBins[a], storeBins[b]) || medicine(a).name.localeCompare(medicine(b).name) || a.localeCompare(b));
  }

  function renderGroup(group) {
    const codes = groupCodes(group);
    const section = element('section', 'inventory-panel balance-group');
    section.dataset.group = group.id;
    const heading = element('div', 'panel-heading');
    const loaded = codes.filter(code => Number.isFinite(balances.get(code)?.quantity)).length;
    heading.append(element('h2', '', group.name), element('span', 'inline-count', `${loaded}/${codes.length} loaded`));
    section.append(heading);
    if (!codes.length) {
      section.append(element('p', 'ledger-empty', group.codes ? 'No medicines selected in this group.' : 'Add other medicines using the search box.'));
      return section;
    }
    const table = element('table', 'ledger-table');
    const thead = element('thead');
    const headers = element('tr');
    for (const label of ['Medicine', 'Closing stock', 'Real count', 'Count check', '']) {
      const th = element('th', label === 'Closing stock' ? 'qty-cell' : '', label);
      th.scope = 'col';
      if (!label) th.setAttribute('aria-label', 'Remove medicine');
      headers.append(th);
    }
    thead.append(headers);
    const tbody = element('tbody');
    for (const code of codes) {
      const drug = medicine(code);
      const result = balances.get(code);
      const row = element('tr');
      row.classList.toggle('count-confirmed', confirmations.has(code));
      const nameCell = element('td');
      nameCell.append(medicineDetails(drug));
      const quantityCell = element('td', 'balance-result-cell');
      if (Number.isFinite(result?.quantity)) {
        const type = result.quantity === 0 ? ' zero' : result.quantity < 0 ? ' negative' : '';
        quantityCell.append(element('span', 'balance-quantity' + type, result.quantity.toLocaleString('en-US', {maximumFractionDigits: 12})));
        if (drug.unit) quantityCell.append(element('span', 'cell-detail', drug.unit));
      } else if (result?.error) {
        quantityCell.append(element('span', 'balance-row-error', 'Unavailable'), element('span', 'cell-detail', result.error));
      } else {
        quantityCell.append(element('span', 'cell-detail', busy ? 'Waiting…' : '—'));
      }
      const realCell = element('td', 'balance-real-cell');
      const input = element('input', 'balance-real-count');
      input.type = 'number';
      input.min = '0';
      input.step = 'any';
      input.inputMode = 'decimal';
      input.value = result?.realCount ?? '';
      input.disabled = busy || Boolean(submittedSnapshot) || !Number.isFinite(result?.quantity);
      input.setAttribute('aria-label', 'Real count for ' + drug.name + ' (' + code + ')');
      const difference = element('span', 'cell-detail balance-variance');
      realCell.append(input, difference);
      const checkCell = element('td');
      const check = element('button', 'inventory-button small balance-check', confirmations.has(code) ? '✓ Counted' : 'Confirm');
      check.type = 'button';
      check.setAttribute('aria-pressed', String(confirmations.has(code)));
      check.setAttribute('aria-label', 'Confirm real count for ' + drug.name + ' (' + code + ')');
      check.title = 'Confirm the entered physical count';
      const updateRow = () => {
        const count = realCount(result);
        const variance = count === null ? 0 : count - result.quantity;
        const discrepant = variance !== 0;
        const invalid = Number.isFinite(result?.quantity) && count === null;
        const confirmed = confirmations.has(code);
        input.setAttribute('aria-invalid', String(invalid));
        difference.textContent = invalid ? 'Enter 0 or more' : discrepant
          ? `${variance > 0 ? '+' : ''}${variance.toLocaleString('en-US', {maximumFractionDigits: 12})}` : '';
        difference.hidden = !invalid && !discrepant;
        row.classList.toggle('count-discrepancy', discrepant);
        row.classList.toggle('count-confirmed', confirmed);
        check.textContent = confirmed ? '✓ Counted' : 'Confirm';
        check.setAttribute('aria-pressed', String(confirmed));
        check.disabled = busy || Boolean(submittedSnapshot) || count === null;
      };
      input.addEventListener('input', () => {
        result.realCount = input.value;
        confirmations.delete(code);
        draftSnapshot = null;
        submissionFeedback();
        updateRow();
        updateControls();
      });
      check.addEventListener('click', () => {
        if (confirmations.has(code)) confirmations.delete(code);
        else confirmations.set(code, new Date().toISOString());
        draftSnapshot = null;
        submissionFeedback();
        updateRow();
        updateControls();
      });
      updateRow();
      checkCell.append(check);
      const action = element('td');
      const remove = element('button', 'inventory-button small balance-remove', '×');
      remove.type = 'button';
      remove.disabled = busy;
      remove.title = 'Remove from balance list';
      remove.setAttribute('aria-label', 'Remove ' + drug.name + ' (' + code + ')');
      remove.addEventListener('click', () => {
        selected.delete(code);
        balances.delete(code);
        selectionChanged();
      });
      action.append(remove);
      row.append(nameCell, quantityCell, realCell, checkCell, action);
      tbody.append(row);
    }
    table.append(thead, tbody);
    section.append(table);
    return section;
  }

  function updateControls() {
    for (const group of groups.filter(group => group.codes)) {
      const count = group.codes.filter(code => selected.has(code)).length;
      const button = $('balance-' + group.id);
      const pressed = count === group.codes.length ? 'true' : count ? 'mixed' : 'false';
      button.setAttribute('aria-pressed', pressed);
      button.classList.toggle('primary', pressed === 'true');
      button.textContent = `${pressed === 'true' ? '✓ ' : pressed === 'mixed' ? '− ' : ''}${group.name} (${count}/${group.codes.length})`;
      button.disabled = !ready || busy;
    }
    $('balance-clear').disabled = !ready || busy || !selected.size;
    $('balance-store').disabled = $('balance-date').disabled = $('balance-search').disabled = !ready || busy;
    $('balance-refresh').disabled = !ready || busy || !selected.size;
    $('balance-refresh').textContent = busy ? 'Loading…' : balances.size ? 'Refresh balances' : 'Load balances';
    $('balance-confirmed').textContent = confirmations.size;
    $('balance-confirm-total').textContent = selected.size;
    $('balance-confirm-progress').max = Math.max(1, selected.size);
    $('balance-confirm-progress').value = confirmations.size;
    $('balance-checked-by').disabled = !ready || busy || Boolean(submittedSnapshot);
    $('balance-submit').disabled = !ready || busy || Boolean(submittedSnapshot) || !allConfirmed() || !validChecker();
    $('balance-submit').textContent = submittedSnapshot ? 'Sent for approval' : 'Send for pharmacist approval';
    const differences = [...selected].filter(code => {
      const result = balances.get(code);
      const count = realCount(result);
      return count !== null && count !== result.quantity;
    }).length;
    const countHint = submittedSnapshot ? 'Snapshot saved. Open Balance records / approvals.' : allConfirmed()
      ? 'All selected medicines confirmed. Enter your name or staff ID and send the snapshot.'
      : 'Enter the real count and confirm each medicine. Differences are sent for pharmacist review.';
    $('balance-confirm-hint').textContent = differences ? `${differences} count difference(s) · ${countHint}` : countHint;
    const recordsParams = new URLSearchParams({store: $('balance-store').value, date: $('balance-date').value});
    if (submittedSnapshot) recordsParams.set('snapshot', submittedSnapshot.snapshotId);
    $('balance-records-link').href = 'page-inventory-balance-records.html?' + recordsParams.toString();
  }

  function render() {
    const results = [...selected].map(code => balances.get(code));
    $('balance-selected').textContent = selected.size;
    $('balance-loaded').textContent = results.filter(result => Number.isFinite(result?.quantity)).length;
    $('balance-zero').textContent = results.filter(result => result?.quantity === 0).length;
    $('balance-unavailable').textContent = results.filter(result => result?.error).length;
    $('balance-groups').replaceChildren(...groups.map(renderGroup));
    updateControls();
  }

  function renderSearch() {
    const term = $('balance-search').value.trim().toLowerCase();
    const words = term.split(/\s+/);
    searchMatches = term ? [...catalog.values()].filter(drug => words.every(word => `${drug.name} ${drug.code}`.toLowerCase().includes(word))) : [];
    searchMatches.sort((a, b) => Number(b.code === term) - Number(a.code === term) || a.name.localeCompare(b.name));
    const results = $('balance-search-results');
    results.replaceChildren(...searchMatches.slice(0, 15).map(drug => {
      const row = element('div', 'catalog-result');
      const info = element('div', 'drug-info');
      info.append(element('strong', '', drug.name), element('span', 'drug-code', drug.code));
      const added = selected.has(drug.code);
      const button = element('button', 'inventory-button small' + (added ? '' : ' primary'), added ? 'Added' : 'Add');
      button.type = 'button';
      button.disabled = added || busy;
      button.addEventListener('click', () => addMedicine(drug));
      row.append(info, button);
      return row;
    }));
    results.hidden = !searchMatches.length;
    $('balance-search-hint').textContent = !term ? 'Add medicines to the balance list.' : searchMatches.length ? `${searchMatches.length} matching medicines` : 'No medicine found.';
  }

  function addMedicine(drug) {
    selected.add(drug.code);
    $('balance-search').value = '';
    selectionChanged();
    $('balance-search-hint').textContent = 'Added ' + drug.name + '.';
    $('balance-search').focus();
  }

  function selectionChanged() {
    resetConfirmation();
    render();
    renderSearch();
    status('Selection updated. Load balances for the selected medicines.');
  }

  function changeScope() {
    balances.clear();
    storeBins = {};
    loadedScope = null;
    resetConfirmation();
    render();
    status('Load balances for the selected store and date.');
  }

  async function refresh() {
    if (!ready || busy || !selected.size) return;
    const date = $('balance-date').value;
    const storeCode = $('balance-store').value;
    if (!date || date > dateFormat.format(new Date())) {
      status('Choose today or an earlier balance date.', true);
      return;
    }
    const codes = [...selected];
    let done = 0;
    busy = true;
    balances.clear();
    storeBins = {};
    loadedScope = null;
    resetConfirmation();
    $('balance-progress').hidden = false;
    $('balance-progress-bar').max = codes.length;
    $('balance-progress-bar').value = 0;
    $('balance-progress-text').textContent = `0/${codes.length}`;
    status('Connecting to your signed-in ArcusAir session…');
    render();
    renderSearch();
    try {
      const [stores, state] = await Promise.all([data.listStores(), data.readState(date, date)]);
      const store = stores.find(item => item.code === storeCode);
      if (!store) throw Error(`Store ${storeCode} is unavailable to your ArcusAir login.`);
      loadedScope = {store, date};
      const binDrugs = new Map(codes.map(code => [code, {code, itemMasterUid: state.mappings?.[code]}]));
      for (let offset = 0; offset < codes.length; offset += 4) {
        await Promise.all(codes.slice(offset, offset + 4).map(async code => {
          try {
            let itemMasterUid = state.mappings?.[code];
            if (!itemMasterUid) {
              if (!catalog.has(code)) throw Error('Medicine is missing from the pharmacy database.');
              const linked = await data.linkDrug(code);
              itemMasterUid = linked.mappings[code];
            }
            binDrugs.get(code).itemMasterUid = itemMasterUid;
            const quantity = await data.getStockBalance({itemMasterUid, date, store});
            balances.set(code, {quantity, realCount: String(quantity), itemMasterUid, fetchedAt: new Date().toISOString()});
          } catch (error) {
            balances.set(code, {error: error.message || 'Balance unavailable.'});
          }
          done++;
        }));
        $('balance-progress-bar').value = done;
        $('balance-progress-text').textContent = `${done}/${codes.length}`;
        status(`${store.code} · Loading closing stock for ${date}…`);
        render();
      }
      const bins = await data.getStoreBins({store, drugs: [...binDrugs.values()], onProgress: (done, total) => {
        status(`${store.code} · Checking medicine locations ${done}/${total}…`);
      }});
      storeBins = bins.records;
      const failed = codes.filter(code => balances.get(code)?.error).length;
      status(`${store.code} · ${date} · Checked at ${timeFormat.format(new Date())}${failed ? ` · ${failed} unavailable` : ''}${bins.warning ? ' · ' + bins.warning : ''}`, failed > 0 || Boolean(bins.warning));
    } catch (error) {
      status(error.message || 'Unable to load balances.', true);
    } finally {
      busy = false;
      $('balance-progress').hidden = true;
      render();
      renderSearch();
    }
  }

  async function submitSnapshot() {
    if (busy || submittedSnapshot || !allConfirmed() || !validChecker()) return;
    if (!draftSnapshot) {
      draftSnapshot = {
        snapshotId: crypto.randomUUID(), balanceDate: loadedScope.date,
        storeUid: loadedScope.store.uid, storeCode: loadedScope.store.code,
        checkedBy: $('balance-checked-by').value.trim(),
        lines: [...selected].map(code => {
          const drug = medicine(code), result = balances.get(code);
          return {drugCode: code, drugName: drug.name, unit: drug.unit || '', itemMasterUid: result.itemMasterUid,
            closingStock: result.quantity, countedQuantity: realCount(result), confirmed: true,
            fetchedAt: result.fetchedAt, confirmedAt: confirmations.get(code)};
        }),
      };
    }
    busy = true;
    render();
    renderSearch();
    try {
      submittedSnapshot = await data.submitBalance(draftSnapshot);
      submissionFeedback('Snapshot saved to the pharmacy server. Open Balance records / approvals for pharmacist review.');
    } catch (error) {
      submissionFeedback('Unable to send snapshot. ' + (error.message || 'Retry submission.'), true);
    } finally {
      busy = false;
      render();
      renderSearch();
    }
  }

  function initTheme() {
    const button = $('balance-theme');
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
      if (storage) storage.set({popupTheme: document.body.dataset.theme}).catch(() => {});
    });
  }

  for (const group of groups.filter(group => group.codes)) {
    $('balance-' + group.id).addEventListener('click', () => {
      const all = group.codes.every(code => selected.has(code));
      for (const code of group.codes) {
        if (all) { selected.delete(code); balances.delete(code); }
        else selected.add(code);
      }
      selectionChanged();
    });
  }
  $('balance-clear').addEventListener('click', () => { selected.clear(); balances.clear(); selectionChanged(); });
  $('balance-form').addEventListener('submit', event => { event.preventDefault(); refresh(); });
  $('balance-checked-by').addEventListener('input', () => { draftSnapshot = null; submissionFeedback(); updateControls(); });
  $('balance-submit-form').addEventListener('submit', event => { event.preventDefault(); submitSnapshot(); });
  $('balance-store').addEventListener('change', changeScope);
  $('balance-date').addEventListener('change', changeScope);
  $('balance-search').addEventListener('input', renderSearch);
  $('balance-search-form').addEventListener('submit', event => {
    event.preventDefault();
    const exact = searchMatches.find(drug => drug.code === $('balance-search').value.trim());
    if (exact || searchMatches.length === 1) addMedicine(exact || searchMatches[0]);
    else $('balance-search-results').querySelector('button:not(:disabled)')?.focus();
  });

  async function init() {
    initTheme();
    const today = dateFormat.format(new Date());
    $('balance-date').value = $('balance-date').max = today;
    $('balance-store').replaceChildren(...STORES.map(store => new Option(`${store.code} · ${store.name}`, store.code)));
    const storage = window.chrome?.storage?.local;
    const preference = storage ? await storage.get('inventoryStoreCode').catch(() => ({})) : {};
    const storeCode = params.get('store') || preference.inventoryStoreCode;
    $('balance-store').value = STORES.some(store => store.code === storeCode) ? storeCode : LEGACY_STORE.code;
    try {
      for (const drug of await data.listDrugs()) catalog.set(drug.code, drug);
      for (const code of params.getAll('drug')) if (catalog.has(code)) selected.add(code);
      ready = true;
      render();
      await refresh();
    } catch (error) {
      status(error.message || 'Unable to load the pharmacy medicine database.', true);
      render();
    }
  }
  init();
})();
