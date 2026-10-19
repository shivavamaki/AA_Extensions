/* Shared IPD Queue report and XLS parser. */
(function () {
'use strict';
const IPD_QUEUE_URL = 'https://aa-report.bdms.co.th/jasperserver/flow.html?_flowId=viewReportFlow&output=xls&reportUnit=%2FBDMS%2FOther%2FRT_COMMON_288&userTimezone=Asia/bangkok&decorate=no&selectedorganisationuid=5b20f438d1202e29ce16f710&loginuid=5bb325cb3e4efabebd8ea549&logindepartmentuid=5b857e32136d276403482bca&organisationuid=5b20f438d1202e29ce16f710&userLocale=th&fromamount=null&toamount=null&isduplicate=false&pp=u=5bb325cb3e4efabebd8ea549&r=5b83f09c3238d86bf0d583c7&o=569794170946a3d0d588efe6';
function parseXlsBuffer(buffer) {
  if (!buffer || buffer.byteLength < 4) throw new Error('Empty response from server.');
  const head = new Uint8Array(buffer, 0, Math.min(8, buffer.byteLength));
  const isOle2 = head[0] === 0xD0 && head[1] === 0xCF && head[2] === 0x11 && head[3] === 0xE0;
  const isZip  = head[0] === 0x50 && head[1] === 0x4B;
  if (isZip) throw new Error('Server returned .xlsx — Jasper output must use .xls format.');
  if (isOle2) return parseBiff8(buffer);
  const text = new TextDecoder('utf-8').decode(new Uint8Array(buffer));
  if (/<html/i.test(text.slice(0, 500))) {
    throw new Error('Jasper returned a login page. Use Manual ▾ to open the URL in your browser, download the XLS, then upload it.');
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, 'text/html');
  const tables = Array.from(doc.querySelectorAll('table'));
  if (!tables.length) throw new Error('Unrecognised file format returned by server.');
  return tables.map((tbl, idx) => ({
    name: `Sheet${idx + 1}`,
    rows: Array.from(tbl.querySelectorAll('tr'))
      .map(tr => Array.from(tr.querySelectorAll('td,th'))
        .flatMap(td => Array(parseInt(td.getAttribute('colspan') || '1', 10))
          .fill((td.innerText || td.textContent || '').trim())))
      .filter(r => r.some(c => c !== ''))
  }));
}

function parseIPDQueueXls(sheets) {
  const rows = [];
  if (!sheets || !sheets.length) return rows;
  const raw = sheets[0].rows;
  let currentWard = '';

  for (const r of raw) {
    const c0 = String(r[0] ?? '').trim();
    const c2 = String(r[2] ?? '').trim();   // EN
    const c5 = String(r[5] ?? '').trim();   // Name

    if (!c0 || c0 === 'Current Patient in Ward' || c0 === 'No.') continue;
    if (c5.startsWith('จำนวน') || c0.startsWith('Print')) continue;

    // Ward header: non-numeric col0, empty EN col
    if (isNaN(parseFloat(c0)) && !c2) {
      currentWard = c0;
      continue;
    }

    // Summary / stats page rows (LOCATION, TOTAL etc.)
    if (c0 === 'LOCATION' || c0 === 'GRAND TOTAL' || c0 === 'Cardiac Care Unit' && c5 === '') continue;

    // Data row
    const no = parseFloat(c0);
    if (!isNaN(no) && c2.startsWith('I')) {
      rows.push({
        wardBed:   currentWard,
        name:      c5 || '—',
        visitId:   c2,
        hn:        String(r[3] ?? '').trim(),
        room:      String(r[9] ?? '').trim(),
        age:       r[14] !== undefined && r[14] !== '' ? String(Math.floor(parseFloat(String(r[14])))) : '',
        doctor:    String(r[16] ?? '').trim(),
        diagnosis: String(r[21] ?? '').trim(),
      });
    }
  }
  return rows;
}

function parseBiff8(buffer) {
  const data = new Uint8Array(buffer);
  const dv = new DataView(buffer);
  const SECT = 512;
  const FREE = 0xFFFFFFFF;
  const EOCH = 0xFFFFFFFE;
  const FATS = 0xFFFFFFFD;

  const u32 = (pos) => dv.getUint32(pos, true);

  function sectorBytes(secId) {
    const off = (secId + 1) * SECT;
    return data.slice(off, off + SECT);
  }

  const fatSecIds = [];
  for (let i = 0; i < 109; i++) {
    const s = u32(0x4C + i * 4);
    if (s === FREE || s === EOCH) break;
    fatSecIds.push(s);
  }

  const fat = [];
  for (const sid of fatSecIds) {
    const sec = sectorBytes(sid);
    const sv = new DataView(sec.buffer, sec.byteOffset, sec.byteLength);
    for (let i = 0; i < 128; i++) fat.push(sv.getUint32(i * 4, true));
  }

  function followChain(start) {
    const parts = [];
    let cur = start;
    let guard = 0;
    while (cur !== EOCH && cur !== FREE && cur !== FATS && guard++ < 10000) {
      parts.push(sectorBytes(cur));
      cur = fat[cur];
    }
    const total = parts.reduce((s, p) => s + p.length, 0);
    const out = new Uint8Array(total);
    let off = 0;
    for (const p of parts) {
      out.set(p, off);
      off += p.length;
    }
    return out;
  }

  const firstDir = u32(0x30);
  const dirBytes = followChain(firstDir);
  const dirDv = new DataView(dirBytes.buffer, dirBytes.byteOffset, dirBytes.byteLength);

  const entries = [];
  for (let i = 0; i * 128 < dirBytes.length; i++) {
    const base = i * 128;
    const nameLen = dirDv.getUint16(base + 64, true);
    let name = '';
    if (nameLen > 2) {
      for (let j = 0; j < (nameLen - 2) / 2; j++) {
        name += String.fromCharCode(dirDv.getUint16(base + j * 2, true));
      }
    }
    const objType = dirBytes[base + 66];
    const startSec = dirDv.getUint32(base + 116, true);
    const size = dirDv.getUint32(base + 120, true);
    entries.push({ name, objType, startSec, size });
  }

  const wbEntry = entries.find(e => e.name === 'Workbook' || e.name === 'Book');
  if (!wbEntry) throw new Error('No Workbook stream in OLE2 file');

  const wb = followChain(wbEntry.startSec).slice(0, wbEntry.size);
  const wbDv = new DataView(wb.buffer, wb.byteOffset, wb.byteLength);

  const recs = [];
  let pos = 0;
  while (pos + 4 <= wb.length) {
    const rtype = wbDv.getUint16(pos, true);
    const rlen = wbDv.getUint16(pos + 2, true);
    recs.push({ type: rtype, data: wb.slice(pos + 4, pos + 4 + rlen) });
    pos += 4 + rlen;
  }

  const merged = [];
  for (const r of recs) {
    if (r.type === 0x003C && merged.length) {
      const prev = merged[merged.length - 1];
      const skip = prev.type === 0x00FC ? 1 : 0;
      const combined = new Uint8Array(prev.data.length + r.data.length - skip);
      combined.set(prev.data);
      combined.set(r.data.slice(skip), prev.data.length);
      prev.data = combined;
    } else {
      // Important: push a new object, not the original recs object.
      // Otherwise merging CONTINUE into SST mutates recs[sstStart].data,
      // then the SST parser reads the already-merged data plus CONTINUE again.
      // That truncates SST around index ~873 and later department values become blank.
      merged.push({ type: r.type, data: r.data });
    }
  }

  const sst = [];
  const sstStart = recs.findIndex(r => r.type === 0x00FC);

  if (sstStart >= 0) {
    const sstSegments = [recs[sstStart].data];
    for (let i = sstStart + 1; i < recs.length && recs[i].type === 0x003C; i++) {
      sstSegments.push(recs[i].data);
    }

    let seg = 0;
    let off = 0;

    function curData() {
      return sstSegments[seg] || null;
    }

    function nextSeg() {
      seg++;
      off = 0;
      return seg < sstSegments.length && !!curData();
    }

    function readByte() {
      let d = curData();
      while (seg < sstSegments.length && (!d || off >= d.length)) {
        if (!nextSeg()) return 0;
        d = curData();
      }
      if (!d || off >= d.length) return 0;
      return d[off++] ?? 0;
    }

    function readU16() {
      const b0 = readByte();
      const b1 = readByte();
      return b0 | (b1 << 8);
    }

    function readU32() {
      const b0 = readByte();
      const b1 = readByte();
      const b2 = readByte();
      const b3 = readByte();
      return (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) >>> 0;
    }

    function skipBytes(n) {
      for (let i = 0; i < n; i++) readByte();
    }

    function ensureTextBytes(currentWide) {
      const needed = currentWide ? 2 : 1;
      const d = curData();
      if (!d) return currentWide;
      if (seg < sstSegments.length && off + needed > d.length) {
        if (!nextSeg()) return currentWide;
        const flags = readByte();
        return !!(flags & 0x01);
      }
      return currentWide;
    }

    function readStringChars(charCount, wide) {
      let str = '';
      for (let j = 0; j < charCount; j++) {
        wide = ensureTextBytes(wide);
        if (wide) {
          const lo = readByte();
          const hi = readByte();
          str += String.fromCharCode(lo | (hi << 8));
        } else {
          str += String.fromCharCode(readByte());
        }
      }
      return str;
    }

    // SST header
    readU32(); // total strings
    const uniq = readU32();

    for (let i = 0; i < uniq && seg < sstSegments.length; i++) {
      const charCount = readU16();
      const flags = readByte();
      let wide = !!(flags & 0x01);
      const hasRich = !!(flags & 0x08);
      const hasPhon = !!(flags & 0x04);

      let richRuns = 0;
      let phonSize = 0;
      if (hasRich) richRuns = readU16();
      if (hasPhon) phonSize = readU32();

      const str = readStringChars(charCount, wide);

      if (hasRich) skipBytes(richRuns * 4);
      if (hasPhon) skipBytes(phonSize);

      sst.push(str);
    }
  }

  const sheets = [];
  let curSheet = null;
  let inSheet = false;

  for (const { type, data: d } of merged) {
    const dv2 = new DataView(d.buffer, d.byteOffset, d.byteLength);

    if (type === 0x0809) {
      const bofType = d.length >= 4 ? dv2.getUint16(2, true) : 0;
      if (bofType === 0x0010) {
        curSheet = { rows: {}, merges: [] };
        sheets.push(curSheet);
        inSheet = true;
      } else {
        inSheet = false;
      }
    } else if (type === 0x000A) {
      inSheet = false;
    }

    if (!inSheet || !curSheet) continue;

    if (type === 0x00E5) {
      // MERGEDCELLS: Jasper often stores Department/Store as merged cells.
      // Without expanding these ranges, later rows become blank and print as Unknown.
      const count = d.length >= 2 ? dv2.getUint16(0, true) : 0;
      for (let mi = 0; mi < count; mi++) {
        const off = 2 + mi * 8;
        if (off + 7 >= d.length) break;
        curSheet.merges.push({
          r1: dv2.getUint16(off, true),
          r2: dv2.getUint16(off + 2, true),
          c1: dv2.getUint16(off + 4, true),
          c2: dv2.getUint16(off + 6, true),
        });
      }
    } else if (type === 0x00FD) {
      const row = dv2.getUint16(0, true);
      const col = dv2.getUint16(2, true);
      const sstIdx = dv2.getUint32(6, true);
      setCell(curSheet.rows, row, col, sst[sstIdx] ?? '');
    } else if (type === 0x0203) {
      const row = dv2.getUint16(0, true);
      const col = dv2.getUint16(2, true);
      const val = dv2.getFloat64(6, true);
      setCell(curSheet.rows, row, col, formatNum(val));
    } else if (type === 0x0204) {
      // LABEL: some Jasper XLS cells are stored as inline strings, not LABELSST.
      const row = dv2.getUint16(0, true);
      const col = dv2.getUint16(2, true);
      const charCount = d.length >= 9 ? dv2.getUint16(6, true) : 0;
      const flags = d.length >= 9 ? d[8] : 0;
      const wide = !!(flags & 0x01);
      let p = 9;
      let str = '';
      if (wide) {
        for (let j = 0; j < charCount && p + 1 < d.length; j++, p += 2) {
          str += String.fromCharCode(dv2.getUint16(p, true));
        }
      } else {
        for (let j = 0; j < charCount && p < d.length; j++, p++) {
          str += String.fromCharCode(d[p]);
        }
      }
      setCell(curSheet.rows, row, col, str);
    } else if (type === 0x027E) {
      const row = dv2.getUint16(0, true);
      const col = dv2.getUint16(2, true);
      const rk = dv2.getUint32(6, true);
      let val;

      if (rk & 2) {
        val = (rk >> 2) / (rk & 1 ? 100 : 1);
      } else {
        const tmp = new DataView(new ArrayBuffer(8));
        tmp.setUint32(4, rk & 0xFFFFFFFC, true);
        val = tmp.getFloat64(0, true);
        if (rk & 1) val /= 100;
      }
      setCell(curSheet.rows, row, col, formatNum(val));
    } else if (type === 0x0201) {
      const row = dv2.getUint16(0, true);
      const col = dv2.getUint16(2, true);
      setCell(curSheet.rows, row, col, '');
    }
  }

  return sheets.map((sh, i) => {
    // Expand merged cells before converting to dense rows.
    // This fixes Jasper XLS where Department/Store values are merged over many item rows.
    (sh.merges || []).forEach(m => {
      // Only expand vertical merges. Horizontal title/header merges should not be copied
      // into every column because that breaks column detection.
      if (m.r2 <= m.r1) return;
      const topLeft = sh.rows[m.r1]?.[m.c1];
      if (topLeft === undefined || topLeft === null || topLeft === '') return;
      for (let rr = m.r1; rr <= m.r2; rr++) {
        if (!sh.rows[rr]) sh.rows[rr] = {};
        for (let cc = m.c1; cc <= m.c2; cc++) {
          if (sh.rows[rr][cc] === undefined || sh.rows[rr][cc] === null || sh.rows[rr][cc] === '') {
            sh.rows[rr][cc] = topLeft;
          }
        }
      }
    });

    const rowNums = Object.keys(sh.rows).map(Number).sort((a, b) => a - b);
    if (!rowNums.length) return null;
    const maxCol = Math.max(0, ...rowNums.map(r => {
      const cols = Object.keys(sh.rows[r] || {}).map(Number).filter(Number.isFinite);
      return cols.length ? Math.max(...cols) : 0;
    }));
    const rows = rowNums.map(r =>
      Array.from({ length: maxCol + 1 }, (_, c) => (sh.rows[r] || {})[c] ?? '')
    );
    return { name: `Sheet${i + 1}`, rows };
  }).filter(Boolean);
}

function setCell(rowMap, row, col, val) {
  if (!rowMap[row]) rowMap[row] = {};
  rowMap[row][col] = val;
}

function formatNum(n) {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 1e10) / 1e10);
}


window.BKNIPDRoster = {parseXlsBuffer, parseBiff8, parseIPDQueueXls, IPD_QUEUE_URL};
})();
