'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const data = window.BKNInventoryData;
  const {STORES} = window.BKNInventoryConfig;
  const params = new URLSearchParams(location.search);
  const dateFormat = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit'});
  const timeFormat = new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Bangkok', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'});
  let records = [];
  let pharmacists = [];
  let current = null;
  let busy = false;
  let requestedId = params.get('snapshot');

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function formatTime(value) {
    const date = new Date(value);
    return value && Number.isFinite(date.getTime()) ? timeFormat.format(date) : '—';
  }

  function setMessage(message, error = false) {
    $('records-message').textContent = message;
    $('records-message').style.color = error ? 'var(--red)' : '';
  }

  function feedback(message = '', error = false) {
    $('snapshot-feedback').textContent = message;
    $('snapshot-feedback').className = 'feedback ' + (error ? 'error' : 'success');
    $('snapshot-feedback').hidden = !message;
  }

  function badge(record) {
    return element('span', 'line-status ' + (record.status === 'approved' ? 'signed' : ''), record.status === 'approved' ? 'Approved' : 'Pending approval');
  }

  function updateControls() {
    for (const id of ['records-from', 'records-to', 'records-store', 'records-status', 'records-refresh']) $(id).disabled = busy;
    for (const button of $('records-list').querySelectorAll('button')) button.disabled = busy;
    $('snapshot-pharmacist').disabled = busy || !current || current.status !== 'pending' || !pharmacists.length;
    $('snapshot-approve').disabled = $('snapshot-pharmacist').disabled || !$('snapshot-pharmacist').value;
  }

  function renderList() {
    $('records-count').textContent = records.length;
    $('records-pending').textContent = `${records.filter(record => record.status === 'pending').length} pending`;
    const fragment = document.createDocumentFragment();
    for (const record of records) {
      const button = element('button', 'record-card');
      button.type = 'button';
      button.setAttribute('aria-pressed', String(current?.snapshotId === record.snapshotId));
      const heading = element('span', 'record-card-top');
      heading.append(element('strong', 'record-date', record.balanceDate), badge(record));
      button.append(heading, element('strong', '', record.storeCode + ' · ' + record.storeName),
        element('span', 'record-count', `${record.medicineCount} medicines · ${record.checkedBy}${record.differenceCount ? ` · ${record.differenceCount} differences` : ''}`),
        element('span', 'record-count', 'Submitted ' + formatTime(record.submittedAt)));
      button.addEventListener('click', () => openSnapshot(record));
      fragment.append(button);
    }
    if (!records.length) fragment.append(element('p', 'ledger-empty', busy ? 'Loading snapshots…' : 'No balance snapshots match the filters.'));
    $('records-list').replaceChildren(fragment);
    updateControls();
  }

  function renderDetail() {
    $('snapshot-empty').hidden = Boolean(current);
    $('snapshot-detail').hidden = !current;
    $('snapshot-state').hidden = !current;
    if (!current) { updateControls(); return; }
    const state = badge(current);
    $('snapshot-state').className = state.className;
    $('snapshot-state').textContent = state.textContent;
    const details = [
      ['Pharmacy store', `${current.storeCode} · ${current.storeName}`], ['Balance date', current.balanceDate],
      ['Medicines confirmed', current.lines.length], ['Count differences', current.lines.filter(line => line.closingStock !== line.countedQuantity).length], ['Checked by', current.checkedBy],
      ['Submitted', formatTime(current.submittedAt)], ['Snapshot ID', current.snapshotId],
    ];
    if (current.status === 'approved') details.push(['Approved by', current.approvedBy], ['Approved at', formatTime(current.approvedAt)]);
    $('snapshot-meta').replaceChildren(...details.map(([label, value]) => {
      const field = element('div');
      field.append(element('dt', '', label), element('dd', '', value));
      return field;
    }));
    const lines = [...current.lines].sort((a, b) => a.drugName.localeCompare(b.drugName));
    $('snapshot-lines').replaceChildren(...lines.map(line => {
      const row = element('tr');
      const medicine = element('td');
      medicine.append(element('strong', '', line.drugName), element('span', 'cell-detail drug-code', line.drugCode));
      const closing = element('td', 'qty-cell');
      closing.append(element('span', 'quantity', line.closingStock.toLocaleString('en-US', {maximumFractionDigits: 12})), element('span', 'cell-detail', line.unit));
      const count = element('td', 'qty-cell');
      const difference = line.countedQuantity - line.closingStock;
      const discrepant = difference !== 0;
      count.append(element('span', 'quantity ' + (discrepant ? 'snapshot-discrepancy' : 'snapshot-matched'), (discrepant ? '' : '✓ ') + line.countedQuantity.toLocaleString('en-US', {maximumFractionDigits: 12})), element('span', 'cell-detail', line.unit));
      const variance = element('td', 'qty-cell');
      variance.append(element('span', 'quantity ' + (discrepant ? 'snapshot-discrepancy' : 'snapshot-matched'), (difference > 0 ? '+' : '') + difference.toLocaleString('en-US', {maximumFractionDigits: 12})));
      row.classList.toggle('snapshot-count-difference', discrepant);
      const times = element('td');
      times.append(element('span', '', formatTime(line.confirmedAt)), element('span', 'cell-detail', 'Balance fetched ' + formatTime(line.fetchedAt)));
      row.append(medicine, closing, count, variance, times);
      return row;
    }));
    const select = $('snapshot-pharmacist');
    const oldName = select.value;
    select.replaceChildren(new Option('Select your name', ''), ...pharmacists.filter(name => name.toLowerCase() !== current.checkedBy.toLowerCase()).map(name => new Option(name, name)));
    if ([...select.options].some(option => option.value === oldName)) select.value = oldName;
    $('snapshot-approval').hidden = current.status !== 'pending';
    updateControls();
  }

  async function openSnapshot(record) {
    if (busy) return;
    busy = true;
    updateControls();
    feedback();
    try {
      current = await data.balanceSnapshot(record.snapshotId, record.balanceDate);
    } catch (error) {
      setMessage(error.message || 'Unable to load snapshot.', true);
    } finally {
      busy = false;
      renderList();
      renderDetail();
    }
  }

  async function refresh() {
    if (busy) return;
    const filters = {from: $('records-from').value, to: $('records-to').value, storeCode: $('records-store').value, status: $('records-status').value};
    if (!filters.from || !filters.to || filters.from > filters.to) {
      setMessage('Choose a valid date range.', true);
      return;
    }
    busy = true;
    feedback();
    setMessage('Loading shared balance snapshots…');
    updateControls();
    try {
      const [history, directory] = await Promise.allSettled([data.balanceHistory(filters), data.listPharmacists()]);
      if (history.status === 'rejected') throw history.reason;
      records = history.value;
      pharmacists = directory.status === 'fulfilled' ? directory.value : [];
      const chosen = records.find(record => record.snapshotId === (requestedId || current?.snapshotId));
      requestedId = null;
      current = chosen ? await data.balanceSnapshot(chosen.snapshotId, chosen.balanceDate) : null;
      setMessage(directory.status === 'rejected' ? 'Staff directory unavailable. Refresh records to retry pharmacist approval.' : `Shared pharmacy records · Refreshed ${formatTime(new Date())}`, directory.status === 'rejected');
    } catch (error) {
      records = [];
      current = null;
      setMessage(error.message === 'Unknown inventory action' ? 'Restart the updated pharmacy server to enable balance snapshots.' : error.message || 'Unable to load records.', true);
    } finally {
      busy = false;
      renderList();
      renderDetail();
    }
  }

  async function approve() {
    if (busy || !current || current.status !== 'pending' || !$('snapshot-pharmacist').value) return;
    const pharmacist = $('snapshot-pharmacist').value;
    busy = true;
    updateControls();
    feedback();
    try {
      current = await data.approveBalance(current.snapshotId, current.balanceDate, pharmacist);
      records = records.map(record => record.snapshotId === current.snapshotId ? {...record, status: current.status, approvedAt: current.approvedAt, approvedBy: current.approvedBy} : record)
        .filter(record => !$('records-status').value || record.status === $('records-status').value);
      feedback('Pharmacist approval saved to the pharmacy server.');
    } catch (error) {
      feedback(error.message || 'Unable to approve snapshot. Refresh and retry.', true);
      try { current = await data.balanceSnapshot(current.snapshotId, current.balanceDate); } catch (_) { /* Keep the review available for retry. */ }
    } finally {
      busy = false;
      renderList();
      renderDetail();
    }
  }

  function initTheme() {
    const button = $('records-theme');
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

  $('records-filter').addEventListener('submit', event => { event.preventDefault(); refresh(); });
  $('snapshot-pharmacist').addEventListener('change', updateControls);
  $('snapshot-approval').addEventListener('submit', event => { event.preventDefault(); approve(); });
  initTheme();
  const today = dateFormat.format(new Date());
  const date = params.get('date');
  $('records-from').value = date || dateFormat.format(new Date(Date.now() - 7 * 86400000));
  $('records-to').value = date || today;
  $('records-store').replaceChildren(new Option('All pharmacy stores', ''), ...STORES.map(store => new Option(`${store.code} · ${store.name}`, store.code)));
  $('records-store').value = STORES.some(store => store.code === params.get('store')) ? params.get('store') : '';
  refresh();
  setInterval(() => {
    if (!document.hidden && !current && !busy && !$('records-filter').contains(document.activeElement)) refresh();
  }, 30000);
})();
