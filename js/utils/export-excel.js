/* ==========================================================================
   FINMATE – Pure-JS OpenXML Excel (.xlsx) Generator (10 Sheets)
   Compatible with Microsoft Excel & Google Sheets (Formulas, IDR, Dropdowns, CF)
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const Calc = Finmate.Calc;

  const SHEETS = [
    { id: 'dashboard', name: 'Dashboard' },
    { id: 'family-profile', name: 'Family Profile' },
    { id: 'vision-board', name: 'Vision Board' },
    { id: 'family-goals', name: 'Family Goals' },
    { id: 'financial-planner', name: 'Financial Planner' },
    { id: 'house-vehicle', name: 'House & Vehicle' },
    { id: 'education-fund', name: 'Education Fund' },
    { id: 'worship-travel', name: 'Worship & Travel' },
    { id: 'action-plan', name: 'Action Plan' },
    { id: 'evaluation', name: 'Evaluation' }
  ];

  // --- Minimal UTF-8 & CRC32 + Uncompressed ZIP (STORE) Writer ---
  const crcTable = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function toUTF8(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return new Uint8Array(out);
  }

  function buildZip(files) {
    const parts = [];
    const central = [];
    let offset = 0;

    files.forEach(function (file) {
      const nameBytes = toUTF8(file.name);
      const dataBytes = toUTF8(file.content);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local file header (30 bytes + name)
      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8
      lv.setUint16(8, 0, true); // STORE
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      parts.push(lh, dataBytes);

      // Central directory header (46 bytes + name)
      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);

      offset += lh.length + size;
    });

    const centralSize = central.reduce(function (s, c) { return s + c.length; }, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + centralSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    parts.forEach(function (p) { out.set(p, pos); pos += p.length; });
    central.forEach(function (c) { out.set(c, pos); pos += c.length; });
    out.set(eocd, pos);
    return out;
  }

  // --- XML Helpers ---
  function xmlEsc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function colLetter(n) {
    let s = '';
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  // Style indices in xl/styles.xml:
  // 0: normal, 1: title, 2: header (Brown fill, white bold), 3: Rupiah, 4: Percent, 5: Bold Rupiah (total), 6: Accent Label
  function cellStr(ref, val, style) {
    return `<c r="${ref}" t="inlineStr" s="${style || 0}"><is><t>${xmlEsc(val)}</t></is></c>`;
  }
  function cellNum(ref, val, style) {
    const n = Number(val);
    return `<c r="${ref}" s="${style || 0}"><v>${Number.isFinite(n) ? n : 0}</v></c>`;
  }
  function cellFormula(ref, formula, style) {
    return `<c r="${ref}" s="${style || 0}"><f>${xmlEsc(formula)}</f></c>`;
  }

  function buildWorksheetXML(opts) {
    const rowsXml = (opts.rows || []).map(function (r, idx) {
      const rNum = r.num || (idx + 1);
      const cells = r.cells.map(function (c, cIdx) {
        const ref = colLetter(cIdx + 1) + rNum;
        if (c && typeof c === 'object') {
          if (c.f) return cellFormula(ref, c.f, c.s);
          if (c.t === 'n') return cellNum(ref, c.v, c.s);
          return cellStr(ref, c.v, c.s);
        }
        return typeof c === 'number' ? cellNum(ref, c, 0) : cellStr(ref, c, 0);
      }).join('');
      return `<row r="${rNum}"${r.ht ? ` ht="${r.ht}" customHeight="1"` : ''}>${cells}</row>`;
    }).join('');

    const colsXml = opts.colWidths
      ? '<cols>' + opts.colWidths.map(function (w, i) {
          return `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`;
        }).join('') + '</cols>'
      : '';

    const validationsXml = opts.validations && opts.validations.length > 0
      ? `<dataValidations count="${opts.validations.length}">` +
        opts.validations.map(function (v) {
          return `<dataValidation type="list" allowBlank="1" sqref="${v.sqref}"><formula1>&quot;${xmlEsc(v.list)}&quot;</formula1></dataValidation>`;
        }).join('') + '</dataValidations>'
      : '';

    const cfXml = opts.conditionalFormatting && opts.conditionalFormatting.length > 0
      ? opts.conditionalFormatting.map(function (cf) {
          return `<conditionalFormatting sqref="${cf.sqref}"><cfRule type="cellIs" dxfId="${cf.dxfId}" priority="${cf.priority}" operator="${cf.operator}"><formula>${xmlEsc(cf.formula)}</formula></cfRule></conditionalFormatting>`;
        }).join('')
      : '';

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${colsXml}
  <sheetData>${rowsXml}</sheetData>
  ${validationsXml}
  ${cfXml}
</worksheet>`;
  }

  function buildStylesXML() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="&quot;Rp &quot;#,##0"/>
    <numFmt numFmtId="165" formatCode="0.0%"/>
  </numFmts>
  <fonts count="4">
    <font><sz val="10"/><color rgb="FF343434"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FF514438"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF514438"/><name val="Calibri"/></font>
  </fonts>
  <fills count="5">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF514438"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8F6F0"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE8DFD0"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFE2D9CA"/></left>
      <right style="thin"><color rgb="FFE2D9CA"/></right>
      <top style="thin"><color rgb="FFE2D9CA"/></top>
      <bottom style="thin"><color rgb="FFE2D9CA"/></bottom>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="7">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0"/>
    <xf numFmtId="165" fontId="3" fillId="3" borderId="1" xfId="0"/>
    <xf numFmtId="164" fontId="3" fillId="4" borderId="1" xfId="0"/>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0"/>
  </cellXfs>
  <dxfs count="2">
    <dxf><font><b/><color rgb="FF3D5A34"/></font><fill><patternFill patternType="solid"><bgColor rgb="FFEDF3EA"/></patternFill></fill></dxf>
    <dxf><font><b/><color rgb="FF8A6228"/></font><fill><patternFill patternType="solid"><bgColor rgb="FFFBF4E7"/></patternFill></fill></dxf>
  </dxfs>
</styleSheet>`;
  }

  function makeSheetData(sheetId, ws) {
    const fi = ws.familyIdentity || {};
    const statusMap = { not_started: 'Belum Mulai', in_progress: 'Berjalan', completed: 'Tercapai' };
    const apStatusMap = { not_started: 'Belum Dimulai', in_progress: 'Berjalan', completed: 'Selesai', postponed: 'Ditunda' };
    const periodMap = { '1_year': '1 Tahun', '3_years': '3 Tahun', '5_years': '5 Tahun' };

    switch (sheetId) {
      case 'dashboard': {
        return buildWorksheetXML({
          colWidths: [32, 24, 24, 20],
          rows: [
            { ht: 26, cells: [{ v: 'FINMATE – FAMILY GOAL PLANNER BY @ALERISKA', s: 1 }] },
            { cells: [{ v: 'Keluarga: ' + (fi.familyName || 'Keluarga Kami'), s: 6 }, { v: 'Tanggal Ekspor: ' + Finmate.Helpers.todayISO(), s: 0 }] },
            { cells: [] },
            { ht: 22, cells: [{ v: 'Ringkasan Modul', s: 2 }, { v: 'Total Target / Estimasi', s: 2 }, { v: 'Dana Terkumpul', s: 2 }, { v: 'Progress', s: 2 }] },
            { cells: [{ v: 'Family Goals', s: 6 }, { f: "SUM('Family Goals'!D5:D50)", s: 3 }, { f: "SUM('Family Goals'!E5:E50)", s: 3 }, { f: 'IF(B5=0,0,MIN(1,C5/B5))', s: 4 }] },
            { cells: [{ v: 'Financial Planner', s: 6 }, { f: "SUM('Financial Planner'!C5:C50)", s: 3 }, { f: "SUM('Financial Planner'!D5:D50)", s: 3 }, { f: 'IF(B6=0,0,MIN(1,C6/B6))', s: 4 }] },
            { cells: [{ v: 'House & Vehicle (DP + Biaya)', s: 6 }, { f: "SUM('House & Vehicle'!F5:F50)", s: 3 }, { f: "SUM('House & Vehicle'!G5:G50)", s: 3 }, { f: 'IF(B7=0,0,MIN(1,C7/B7))', s: 4 }] },
            { cells: [{ v: 'Education Fund', s: 6 }, { f: "SUM('Education Fund'!E5:E50)", s: 3 }, { f: "SUM('Education Fund'!F5:F50)", s: 3 }, { f: 'IF(B8=0,0,MIN(1,C8/B8))', s: 4 }] },
            { cells: [{ v: 'Worship & Travel', s: 6 }, { f: "SUM('Worship & Travel'!C5:C50)", s: 3 }, { f: "SUM('Worship & Travel'!D5:D50)", s: 3 }, { f: 'IF(B9=0,0,MIN(1,C9/B9))', s: 4 }] },
            { cells: [{ v: 'TOTAL GABUNGAN', s: 2 }, { f: 'SUM(B5:B9)', s: 5 }, { f: 'SUM(C5:C9)', s: 5 }, { f: 'IF(B10=0,0,MIN(1,C10/B10))', s: 4 }] }
          ],
          conditionalFormatting: [
            { sqref: 'D5:D10', dxfId: 0, priority: 1, operator: 'greaterThanOrEqual', formula: '1' },
            { sqref: 'D5:D10', dxfId: 1, priority: 2, operator: 'greaterThanOrEqual', formula: '0.5' }
          ]
        });
      }

      case 'family-profile': {
        const rows = [
          { ht: 26, cells: [{ v: 'FAMILY PROFILE & IDENTITY', s: 1 }] },
          { cells: [] },
          { ht: 22, cells: [{ v: 'Field', s: 2 }, { v: 'Detail', s: 2 }] },
          { cells: [{ v: 'Nama Keluarga', s: 6 }, fi.familyName || ''] },
          { cells: [{ v: 'Tanggal Mulai Perencanaan', s: 6 }, fi.planningStartDate || ''] },
          { cells: [{ v: 'Nama Suami', s: 6 }, (fi.husband && fi.husband.name) || ''] },
          { cells: [{ v: 'Pekerjaan Suami', s: 6 }, (fi.husband && fi.husband.occupation) || ''] },
          { cells: [{ v: 'Nama Istri', s: 6 }, (fi.wife && fi.wife.name) || ''] },
          { cells: [{ v: 'Pekerjaan Istri', s: 6 }, (fi.wife && fi.wife.occupation) || ''] },
          { cells: [{ v: 'Nilai-Nilai Keluarga', s: 6 }, (fi.values || []).join(', ')] },
          { cells: [{ v: 'Visi Keluarga', s: 6 }, fi.vision || ''] },
          { cells: [{ v: 'Misi Keluarga', s: 6 }, fi.mission || ''] },
          { cells: [] },
          { ht: 22, cells: [{ v: 'Nama Anak', s: 2 }, { v: 'Tanggal Lahir', s: 2 }, { v: 'Jenjang', s: 2 }] }
        ];
        (fi.children || []).forEach(function (c) {
          rows.push({ cells: [c.name || '', c.birthDate || '', c.educationLevel || ''] });
        });
        return buildWorksheetXML({ colWidths: [28, 48, 22], rows });
      }

      case 'vision-board': {
        const rows = [
          { ht: 26, cells: [{ v: 'FAMILY VISION BOARD', s: 1 }] },
          { cells: [] },
          { cells: [] },
          { ht: 22, cells: [{ v: 'Judul Impian', s: 2 }, { v: 'Kategori', s: 2 }, { v: 'Target Tahun', s: 2 }, { v: 'Prioritas', s: 2 }, { v: 'Estimasi Biaya', s: 2 }, { v: 'Deskripsi', s: 2 }] }
        ];
        (ws.visionBoard || []).forEach(function (v) {
          rows.push({ cells: [v.title || '', v.category || '', v.targetYear || '', v.priority || 'Sedang', { t: 'n', v: Calc.parseIDR(v.estimatedCost), s: 3 }, v.description || ''] });
        });
        for (let i = 0; i < 5; i++) rows.push({ cells: ['', '', '', '', { t: 'n', v: 0, s: 3 }, ''] });
        const last = rows.length;
        rows.push({ cells: [{ v: 'TOTAL ESTIMASI', s: 2 }, '', '', '', { f: `SUM(E5:E${last})`, s: 5 }, ''] });
        return buildWorksheetXML({
          colWidths: [28, 22, 14, 14, 20, 36],
          rows,
          validations: [{ sqref: `D5:D${last}`, list: 'Tinggi,Sedang,Rendah' }]
        });
      }

      case 'family-goals': {
        const rows = [
          { ht: 26, cells: [{ v: 'FAMILY GOALS (1, 3, 5 TAHUN)', s: 1 }] },
          { cells: [] },
          { cells: [] },
          { ht: 22, cells: [{ v: 'Judul Goal', s: 2 }, { v: 'Periode', s: 2 }, { v: 'Kategori', s: 2 }, { v: 'Target Dana', s: 2 }, { v: 'Dana Terkumpul', s: 2 }, { v: 'Sisa Target', s: 2 }, { v: 'Progress', s: 2 }, { v: 'Deadline', s: 2 }, { v: 'PJ', s: 2 }, { v: 'Status', s: 2 }] }
        ];
        const goals = ws.goals || [];
        goals.forEach(function (g, idx) {
          const r = 5 + idx;
          rows.push({
            cells: [
              g.title || '', periodMap[g.period] || '1 Tahun', g.category || '',
              { t: 'n', v: Calc.parseIDR(g.targetAmount), s: 3 },
              { t: 'n', v: Calc.parseIDR(g.currentAmount), s: 3 },
              { f: `MAX(0,D${r}-E${r})`, s: 3 },
              { f: `IF(D${r}=0,0,MIN(1,E${r}/D${r}))`, s: 4 },
              g.deadline || '', g.responsible || 'Suami & Istri', statusMap[g.status] || 'Berjalan'
            ]
          });
        });
        for (let i = 0; i < 5; i++) {
          const r = rows.length + 1;
          rows.push({ cells: ['', '', '', { t: 'n', v: 0, s: 3 }, { t: 'n', v: 0, s: 3 }, { f: `MAX(0,D${r}-E${r})`, s: 3 }, { f: `IF(D${r}=0,0,MIN(1,E${r}/D${r}))`, s: 4 }, '', '', ''] });
        }
        const last = rows.length;
        rows.push({ cells: [{ v: 'TOTAL', s: 2 }, '', '', { f: `SUM(D5:D${last})`, s: 5 }, { f: `SUM(E5:E${last})`, s: 5 }, { f: `SUM(F5:F${last})`, s: 5 }, { f: `IF(D${last + 1}=0,0,MIN(1,E${last + 1}/D${last + 1}))`, s: 4 }, '', '', ''] });
        return buildWorksheetXML({
          colWidths: [28, 12, 16, 18, 18, 18, 12, 14, 15, 14],
          rows,
          validations: [
            { sqref: `B5:B${last}`, list: '1 Tahun,3 Tahun,5 Tahun' },
            { sqref: `J5:J${last}`, list: 'Belum Mulai,Berjalan,Tercapai' }
          ],
          conditionalFormatting: [
            { sqref: `G5:G${last}`, dxfId: 0, priority: 1, operator: 'greaterThanOrEqual', formula: '1' }
          ]
        });
      }

      case 'financial-planner': {
        const fin = ws.financial || { monthlyIncomeTarget: 0, items: [] };
        const rows = [
          { ht: 26, cells: [{ v: 'FINANCIAL PLANNER', s: 1 }] },
          { cells: [{ v: 'Target Penghasilan / Bulan', s: 6 }, { t: 'n', v: Calc.parseIDR(fin.monthlyIncomeTarget), s: 5 }] },
          { cells: [] },
          { ht: 22, cells: [{ v: 'Nama Pos', s: 2 }, { v: 'Kategori', s: 2 }, { v: 'Target Nominal', s: 2 }, { v: 'Terkumpul', s: 2 }, { v: 'Sisa Target', s: 2 }, { v: 'Progress', s: 2 }, { v: 'Target Tanggal', s: 2 }, { v: 'Catatan', s: 2 }] }
        ];
        (fin.items || []).forEach(function (it, idx) {
          const r = 5 + idx;
          rows.push({
            cells: [
              it.title || '', it.category || '',
              { t: 'n', v: Calc.parseIDR(it.targetAmount), s: 3 },
              { t: 'n', v: Calc.parseIDR(it.currentAmount), s: 3 },
              { f: `MAX(0,C${r}-D${r})`, s: 3 },
              { f: `IF(C${r}=0,0,MIN(1,D${r}/C${r}))`, s: 4 },
              it.deadline || '', it.notes || ''
            ]
          });
        });
        for (let i = 0; i < 5; i++) {
          const r = rows.length + 1;
          rows.push({ cells: ['', '', { t: 'n', v: 0, s: 3 }, { t: 'n', v: 0, s: 3 }, { f: `MAX(0,C${r}-D${r})`, s: 3 }, { f: `IF(C${r}=0,0,MIN(1,D${r}/C${r}))`, s: 4 }, '', ''] });
        }
        const last = rows.length;
        rows.push({ cells: [{ v: 'TOTAL', s: 2 }, '', { f: `SUM(C5:C${last})`, s: 5 }, { f: `SUM(D5:D${last})`, s: 5 }, { f: `SUM(E5:E${last})`, s: 5 }, { f: `IF(C${last + 1}=0,0,MIN(1,D${last + 1}/C${last + 1}))`, s: 4 }, '', ''] });
        return buildWorksheetXML({
          colWidths: [26, 18, 18, 18, 18, 12, 14, 28],
          rows,
          validations: [{ sqref: `B5:B${last}`, list: 'Dana Darurat,Tabungan,Investasi,Pelunasan Utang,Target Aset,Passive Income' }],
          conditionalFormatting: [{ sqref: `F5:F${last}`, dxfId: 0, priority: 1, operator: 'greaterThanOrEqual', formula: '1' }]
        });
      }

      case 'house-vehicle': {
        const rows = [
          { ht: 26, cells: [{ v: 'HOUSE & VEHICLE PLANNER', s: 1 }] },
          { cells: [] },
          { cells: [] },
          { ht: 22, cells: [{ v: 'Nama Aset', s: 2 }, { v: 'Jenis', s: 2 }, { v: 'Harga Aset', s: 2 }, { v: 'Target DP', s: 2 }, { v: 'Biaya Tambahan', s: 2 }, { v: 'Total Dana Awal', s: 2 }, { v: 'Terkumpul', s: 2 }, { v: 'Kekurangan', s: 2 }, { v: 'Progress', s: 2 }, { v: 'Est. Cicilan/Bln', s: 2 }] }
        ];
        (ws.assets || []).forEach(function (a, idx) {
          const r = 5 + idx;
          const m = Calc.calcAssetMetrics(a);
          rows.push({
            cells: [
              a.name || '', a.type === 'vehicle' ? 'Kendaraan' : 'Rumah',
              { t: 'n', v: m.assetPrice, s: 3 }, { t: 'n', v: m.dpAmount, s: 3 }, { t: 'n', v: m.additionalCost, s: 3 },
              { f: `D${r}+E${r}`, s: 3 }, { t: 'n', v: m.currentSavings, s: 3 }, { f: `MAX(0,F${r}-G${r})`, s: 3 },
              { f: `IF(F${r}=0,0,MIN(1,G${r}/F${r}))`, s: 4 }, { t: 'n', v: m.estimatedInstallment, s: 3 }
            ]
          });
        });
        for (let i = 0; i < 4; i++) {
          const r = rows.length + 1;
          rows.push({ cells: ['', '', { t: 'n', v: 0, s: 3 }, { t: 'n', v: 0, s: 3 }, { t: 'n', v: 0, s: 3 }, { f: `D${r}+E${r}`, s: 3 }, { t: 'n', v: 0, s: 3 }, { f: `MAX(0,F${r}-G${r})`, s: 3 }, { f: `IF(F${r}=0,0,MIN(1,G${r}/F${r}))`, s: 4 }, { t: 'n', v: 0, s: 3 }] });
        }
        return buildWorksheetXML({
          colWidths: [24, 12, 18, 16, 16, 18, 16, 16, 12, 16],
          rows,
          validations: [{ sqref: `B5:B${rows.length}`, list: 'Rumah,Kendaraan' }]
        });
      }

      case 'education-fund': {
        const rows = [
          { ht: 26, cells: [{ v: 'CHILDREN EDUCATION FUND', s: 1 }] },
          { cells: [] },
          { cells: [] },
          { ht: 22, cells: [{ v: 'Nama Anak', s: 2 }, { v: 'Jenjang', s: 2 }, { v: 'Tahun Masuk', s: 2 }, { v: 'Inflasi (%/th)', s: 2 }, { v: 'Target Biaya Proyeksi', s: 2 }, { v: 'Terkumpul', s: 2 }, { v: 'Kekurangan', s: 2 }, { v: 'Progress', s: 2 }, { v: 'Tabungan/Bln', s: 2 }] }
        ];
        (ws.educationFund || []).forEach(function (ed, idx) {
          const r = 5 + idx;
          const m = Calc.calcEducationMetrics(ed);
          rows.push({
            cells: [
              ed.childName || '', ed.level || 'SD', ed.entryYear || '',
              { t: 'n', v: m.inflationRate, s: 0 }, { t: 'n', v: m.adjustedCost, s: 3 }, { t: 'n', v: m.currentSavings, s: 3 },
              { f: `MAX(0,E${r}-F${r})`, s: 3 }, { f: `IF(E${r}=0,0,MIN(1,F${r}/E${r}))`, s: 4 }, { t: 'n', v: m.monthlySavings, s: 3 }
            ]
          });
        });
        for (let i = 0; i < 4; i++) {
          const r = rows.length + 1;
          rows.push({ cells: ['', '', '', { t: 'n', v: 0, s: 0 }, { t: 'n', v: 0, s: 3 }, { t: 'n', v: 0, s: 3 }, { f: `MAX(0,E${r}-F${r})`, s: 3 }, { f: `IF(E${r}=0,0,MIN(1,F${r}/E${r}))`, s: 4 }, { t: 'n', v: 0, s: 3 }] });
        }
        return buildWorksheetXML({
          colWidths: [22, 16, 13, 13, 20, 18, 18, 12, 18],
          rows,
          validations: [{ sqref: `B5:B${rows.length}`, list: 'TK,SD,SMP,SMA,Perguruan Tinggi' }]
        });
      }

      case 'worship-travel': {
        const rows = [
          { ht: 26, cells: [{ v: 'WORSHIP & TRAVEL PLANNER', s: 1 }] },
          { cells: [] },
          { cells: [] },
          { ht: 22, cells: [{ v: 'Nama Target', s: 2 }, { v: 'Kategori', s: 2 }, { v: 'Estimasi Biaya', s: 2 }, { v: 'Terkumpul', s: 2 }, { v: 'Sisa Biaya', s: 2 }, { v: 'Progress', s: 2 }, { v: 'Target Tanggal', s: 2 }, { v: 'Persiapan', s: 2 }] }
        ];
        (ws.worshipTravel || []).forEach(function (wt, idx) {
          const r = 5 + idx;
          rows.push({
            cells: [
              wt.title || '', wt.category || '',
              { t: 'n', v: Calc.parseIDR(wt.estimatedCost), s: 3 },
              { t: 'n', v: Calc.parseIDR(wt.currentSavings), s: 3 },
              { f: `MAX(0,C${r}-D${r})`, s: 3 },
              { f: `IF(C${r}=0,0,MIN(1,D${r}/C${r}))`, s: 4 },
              wt.targetDate || '', (wt.preparation || '').replace(/\n/g, '; ')
            ]
          });
        });
        for (let i = 0; i < 4; i++) {
          const r = rows.length + 1;
          rows.push({ cells: ['', '', { t: 'n', v: 0, s: 3 }, { t: 'n', v: 0, s: 3 }, { f: `MAX(0,C${r}-D${r})`, s: 3 }, { f: `IF(C${r}=0,0,MIN(1,D${r}/C${r}))`, s: 4 }, '', ''] });
        }
        return buildWorksheetXML({
          colWidths: [26, 18, 18, 18, 18, 12, 14, 30],
          rows,
          validations: [{ sqref: `B5:B${rows.length}`, list: 'Umrah,Haji,Sedekah,Ibadah Keluarga,Liburan Keluarga,Quality Time,Family Experience' }]
        });
      }

      case 'action-plan': {
        const goals = ws.goals || [];
        const rows = [
          { ht: 26, cells: [{ v: 'FAMILY ACTION PLAN', s: 1 }] },
          { cells: [] },
          { cells: [] },
          { ht: 22, cells: [{ v: 'Aktivitas', s: 2 }, { v: 'Terkait Goal', s: 2 }, { v: 'Penanggung Jawab', s: 2 }, { v: 'Mulai', s: 2 }, { v: 'Deadline', s: 2 }, { v: 'Status', s: 2 }, { v: 'Catatan', s: 2 }] }
        ];
        (ws.actionPlans || []).forEach(function (t) {
          const g = goals.find(function (x) { return x.id === t.goalId; });
          rows.push({ cells: [t.task || '', g ? g.title : '', t.responsible || 'Bersama', t.startDate || '', t.deadline || '', apStatusMap[t.status] || 'Belum Dimulai', t.notes || ''] });
        });
        for (let i = 0; i < 6; i++) rows.push({ cells: ['', '', '', '', '', '', ''] });
        return buildWorksheetXML({
          colWidths: [30, 22, 16, 13, 13, 16, 28],
          rows,
          validations: [
            { sqref: `C5:C${rows.length}`, list: 'Suami,Istri,Bersama' },
            { sqref: `F5:F${rows.length}`, list: 'Belum Dimulai,Berjalan,Selesai,Ditunda' }
          ]
        });
      }

      case 'evaluation': {
        const rows = [
          { ht: 26, cells: [{ v: 'FAMILY EVALUATION & REFLECTION', s: 1 }] },
          { cells: [] },
          { cells: [] },
          { ht: 22, cells: [{ v: 'Periode', s: 2 }, { v: 'Tipe', s: 2 }, { v: 'Tanggal', s: 2 }, { v: 'Pencapaian Terbesar', s: 2 }, { v: 'Tantangan', s: 2 }, { v: 'Kondisi Keuangan', s: 2 }, { v: 'Gratitude Journal', s: 2 }, { v: 'Appreciation Notes', s: 2 }, { v: 'Next Period Planning', s: 2 }] }
        ];
        (ws.evaluations || []).forEach(function (ev) {
          rows.push({
            cells: [
              ev.periodLabel || '', ev.periodType || '', ev.evaluationDate || '',
              ev.biggestAchievement || '', ev.biggestChallenge || '', ev.financialCondition || '',
              ev.gratitudeJournal || '', ev.appreciationNotes || '', ev.nextPeriodPlanning || ''
            ]
          });
        });
        return buildWorksheetXML({ colWidths: [18, 16, 13, 28, 24, 24, 26, 26, 26], rows });
      }

      default:
        return buildWorksheetXML({ rows: [] });
    }
  }

  function generateWorkbookBytes(options) {
    const opts = options || {};
    const ws = opts.workspace || Finmate.Store.state.workspace;
    const selected = Array.isArray(opts.sheetIds) && opts.sheetIds.length > 0
      ? SHEETS.filter(function (s) { return opts.sheetIds.includes(s.id); })
      : SHEETS;

    const files = [];

    const sheetOverrides = selected.map(function (_, i) {
      return `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`;
    }).join('');

    files.push({
      name: '[Content_Types].xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheetOverrides}
</Types>`
    });

    files.push({
      name: '_rels/.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
    });

    const wbSheets = selected.map(function (s, i) {
      return `<sheet name="${xmlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`;
    }).join('');

    files.push({
      name: 'xl/workbook.xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${wbSheets}</sheets>
</workbook>`
    });

    const wbRels = selected.map(function (_, i) {
      return `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`;
    }).join('') + `<Relationship Id="rId${selected.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`;

    files.push({
      name: 'xl/_rels/workbook.xml.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wbRels}</Relationships>`
    });

    files.push({
      name: 'xl/styles.xml',
      content: buildStylesXML()
    });

    selected.forEach(function (s, i) {
      files.push({
        name: `xl/worksheets/sheet${i + 1}.xml`,
        content: makeSheetData(s.id, ws)
      });
    });

    return {
      bytes: buildZip(files),
      sheets: selected,
      fileMap: files
    };
  }

  function downloadExcel(options) {
    const result = generateWorkbookBytes(options);
    const blob = new Blob([result.bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FINMATE-Family-Planner-${Finmate.Helpers.todayISO()}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    return { ok: true, sheetCount: result.sheets.length };
  }

  Finmate.ExportExcel = {
    SHEETS,
    generateWorkbookBytes,
    downloadExcel
  };
})(window);
