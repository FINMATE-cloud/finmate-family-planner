/* ==========================================================================
   FINMATE – PDF Generator (A4 Portrait: Filled Planner & Blank Worksheet)
   Reads live data from Finmate.Store & Finmate.Calc; zero personal data in Blank
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;
  const Calc = Finmate.Calc;

  const MODULES = [
    { id: 'family-identity', label: 'Family Identity' },
    { id: 'vision-board', label: 'Vision Board' },
    { id: 'family-goals', label: 'Family Goals' },
    { id: 'financial-planner', label: 'Financial Planner' },
    { id: 'house-vehicle', label: 'House & Vehicle' },
    { id: 'education-fund', label: 'Education Fund' },
    { id: 'worship-travel', label: 'Worship & Travel' },
    { id: 'action-plan', label: 'Action Plan' },
    { id: 'family-evaluation', label: 'Family Evaluation' }
  ];

  function ruledLines(count) {
    let html = '';
    for (let i = 0; i < count; i++) {
      html += '<div class="write-line"></div>';
    }
    return html;
  }

  function blankTable(headers, rows) {
    let body = '';
    for (let r = 0; r < rows; r++) {
      body += '<tr>' + headers.map(function () { return '<td style="height:26px;"></td>'; }).join('') + '</tr>';
    }
    return `
      <table>
        <thead><tr>${headers.map(function (h) { return `<th>${e(h)}</th>`; }).join('')}</tr></thead>
        <tbody>${body}</tbody>
      </table>
    `;
  }

  function renderFilledModule(modId, ws) {
    const fi = ws.familyIdentity || {};

    switch (modId) {
      case 'family-identity': {
        const children = Array.isArray(fi.children) ? fi.children : [];
        const values = Array.isArray(fi.values) ? fi.values : [];
        return `
          <div class="sec-kicker">01 · IDENTITAS KELUARGA</div>
          <h2>Family Identity</h2>
          <div class="meta-grid">
            <div class="box"><div class="lbl">Nama Keluarga</div><div class="val">${e(fi.familyName || '—')}</div></div>
            <div class="box"><div class="lbl">Tanggal Mulai Perencanaan</div><div class="val">${e(Finmate.Helpers.formatDateID(fi.planningStartDate))}</div></div>
            <div class="box"><div class="lbl">Suami</div><div class="val">${e((fi.husband && fi.husband.name) || '—')}</div><div class="sub">${e((fi.husband && fi.husband.occupation) || '')}</div></div>
            <div class="box"><div class="lbl">Istri</div><div class="val">${e((fi.wife && fi.wife.name) || '—')}</div><div class="sub">${e((fi.wife && fi.wife.occupation) || '')}</div></div>
          </div>
          <div class="box" style="margin-top:10px;"><div class="lbl">Nilai-Nilai Keluarga</div><div class="val">${e(values.join(' · ') || '—')}</div></div>
          <div class="box" style="margin-top:10px;"><div class="lbl">Visi Keluarga</div><div class="val">${e(fi.vision || '—')}</div></div>
          <div class="box" style="margin-top:10px;"><div class="lbl">Misi Keluarga</div><div class="val">${e(fi.mission || '—')}</div></div>
          ${children.length > 0 ? `
            <h3>Data Anak</h3>
            <table>
              <thead><tr><th>Nama Anak</th><th>Tanggal Lahir</th><th>Jenjang</th></tr></thead>
              <tbody>
                ${children.map(function (c) {
                  return `<tr><td>${e(c.name)}</td><td>${e(Finmate.Helpers.formatDateID(c.birthDate))}</td><td>${e(c.educationLevel || '—')}</td></tr>`;
                }).join('')}
              </tbody>
            </table>` : ''}
        `;
      }

      case 'vision-board': {
        const list = ws.visionBoard || [];
        return `
          <div class="sec-kicker">02 · PAPAN VISI KELUARGA</div>
          <h2>Family Vision Board</h2>
          ${list.length === 0 ? '<p class="empty">Belum ada data Vision Board.</p>' : `
            <table>
              <thead><tr><th>Impian</th><th>Kategori</th><th>Target Tahun</th><th>Prioritas</th><th>Estimasi Biaya</th></tr></thead>
              <tbody>
                ${list.map(function (v) {
                  return `<tr><td><strong>${e(v.title)}</strong><div class="sub">${e(v.description || '')}</div></td><td>${e(v.category)}</td><td>${e(v.targetYear || '—')}</td><td>${e(v.priority || 'Sedang')}</td><td class="num">${e(Calc.formatIDR(v.estimatedCost))}</td></tr>`;
                }).join('')}
              </tbody>
            </table>`}
        `;
      }

      case 'family-goals': {
        const list = ws.goals || [];
        return `
          <div class="sec-kicker">03 · TARGET KELUARGA (1, 3, 5 TAHUN)</div>
          <h2>Family Goals</h2>
          ${list.length === 0 ? '<p class="empty">Belum ada Family Goals.</p>' : `
            <table>
              <thead><tr><th>Target</th><th>Periode</th><th>Target Dana</th><th>Terkumpul</th><th>Sisa</th><th>Progress</th><th>Deadline</th></tr></thead>
              <tbody>
                ${list.map(function (g) {
                  const m = Calc.calcGoalMetrics(g);
                  const pLbl = g.period === '5_years' ? '5 Th' : (g.period === '3_years' ? '3 Th' : '1 Th');
                  return `<tr><td><strong>${e(g.title)}</strong><div class="sub">${e(g.category || '')} · ${e(g.responsible || '')}</div></td><td>${pLbl}</td><td class="num">${e(Calc.formatIDR(m.target))}</td><td class="num">${e(Calc.formatIDR(m.current))}</td><td class="num">${e(Calc.formatIDR(m.remaining))}</td><td class="num">${m.progress}%</td><td>${e(Finmate.Helpers.formatDateID(g.deadline))}</td></tr>`;
                }).join('')}
              </tbody>
            </table>`}
        `;
      }

      case 'financial-planner': {
        const fin = ws.financial || { monthlyIncomeTarget: 0, items: [] };
        const items = fin.items || [];
        return `
          <div class="sec-kicker">04 · PERENCANAAN KEUANGAN</div>
          <h2>Financial Planner</h2>
          <div class="box" style="margin-bottom:12px;"><div class="lbl">Target Penghasilan Keluarga / Bulan</div><div class="val">${e(Calc.formatIDR(fin.monthlyIncomeTarget))}</div></div>
          ${items.length === 0 ? '<p class="empty">Belum ada pos keuangan tercatat.</p>' : `
            <table>
              <thead><tr><th>Pos Keuangan</th><th>Kategori</th><th>Target</th><th>Terkumpul</th><th>Sisa</th><th>Tabungan/Bln</th><th>Progress</th></tr></thead>
              <tbody>
                ${items.map(function (i) {
                  const m = Calc.calcGoalMetrics(i);
                  return `<tr><td>${e(i.title)}</td><td>${e(i.category)}</td><td class="num">${e(Calc.formatIDR(m.target))}</td><td class="num">${e(Calc.formatIDR(m.current))}</td><td class="num">${e(Calc.formatIDR(m.remaining))}</td><td class="num">${e(Calc.formatIDR(m.monthlySavings))}</td><td class="num">${m.progress}%</td></tr>`;
                }).join('')}
              </tbody>
            </table>`}
        `;
      }

      case 'house-vehicle': {
        const list = ws.assets || [];
        return `
          <div class="sec-kicker">05 · RENCANA RUMAH &amp; KENDARAAN</div>
          <h2>House &amp; Vehicle Planner</h2>
          ${list.length === 0 ? '<p class="empty">Belum ada rencana rumah atau kendaraan.</p>' : `
            <table>
              <thead><tr><th>Aset</th><th>Harga Target</th><th>DP + Biaya</th><th>Terkumpul</th><th>Kekurangan</th><th>Est. Cicilan/Bln</th><th>Progress</th></tr></thead>
              <tbody>
                ${list.map(function (a) {
                  const m = Calc.calcAssetMetrics(a);
                  return `<tr><td><strong>${e(a.name)}</strong><div class="sub">${a.type === 'vehicle' ? 'Kendaraan' : 'Rumah'} · Tenor ${m.tenorYears} th</div></td><td class="num">${e(Calc.formatIDR(m.assetPrice))}</td><td class="num">${e(Calc.formatIDR(m.upfrontNeeded))}</td><td class="num">${e(Calc.formatIDR(m.currentSavings))}</td><td class="num">${e(Calc.formatIDR(m.remaining))}</td><td class="num">${e(Calc.formatIDR(m.estimatedInstallment))}</td><td class="num">${m.progress}%</td></tr>`;
                }).join('')}
              </tbody>
            </table>`}
        `;
      }

      case 'education-fund': {
        const list = ws.educationFund || [];
        return `
          <div class="sec-kicker">06 · DANA PENDIDIKAN ANAK</div>
          <h2>Children Education Fund</h2>
          ${list.length === 0 ? '<p class="empty">Belum ada rencana dana pendidikan anak.</p>' : `
            <table>
              <thead><tr><th>Anak &amp; Jenjang</th><th>Masuk</th><th>Biaya Proyeksi</th><th>Terkumpul</th><th>Kekurangan</th><th>Tabungan/Bln</th><th>Progress</th></tr></thead>
              <tbody>
                ${list.map(function (ed) {
                  const m = Calc.calcEducationMetrics(ed);
                  return `<tr><td><strong>${e(ed.childName)}</strong><div class="sub">${e(ed.level)}${m.inflationRate > 0 ? ' · Inflasi ' + m.inflationRate + '%' : ''}</div></td><td>${e(ed.entryYear || '—')}</td><td class="num">${e(Calc.formatIDR(m.adjustedCost))}</td><td class="num">${e(Calc.formatIDR(m.currentSavings))}</td><td class="num">${e(Calc.formatIDR(m.remaining))}</td><td class="num">${e(Calc.formatIDR(m.monthlySavings))}</td><td class="num">${m.progress}%</td></tr>`;
                }).join('')}
              </tbody>
            </table>`}
        `;
      }

      case 'worship-travel': {
        const list = ws.worshipTravel || [];
        return `
          <div class="sec-kicker">07 · IBADAH &amp; PERJALANAN KELUARGA</div>
          <h2>Worship &amp; Travel</h2>
          ${list.length === 0 ? '<p class="empty">Belum ada rencana ibadah atau liburan.</p>' : `
            <table>
              <thead><tr><th>Target</th><th>Kategori</th><th>Estimasi Biaya</th><th>Terkumpul</th><th>Sisa</th><th>Target Tanggal</th><th>Progress</th></tr></thead>
              <tbody>
                ${list.map(function (wt) {
                  const m = Calc.calcGoalMetrics({ targetAmount: wt.estimatedCost, currentAmount: wt.currentSavings, deadline: wt.targetDate });
                  return `<tr><td>${e(wt.title)}</td><td>${e(wt.category)}</td><td class="num">${e(Calc.formatIDR(m.target))}</td><td class="num">${e(Calc.formatIDR(m.current))}</td><td class="num">${e(Calc.formatIDR(m.remaining))}</td><td>${e(Finmate.Helpers.formatDateID(wt.targetDate))}</td><td class="num">${m.progress}%</td></tr>`;
                }).join('')}
              </tbody>
            </table>`}
        `;
      }

      case 'action-plan': {
        const list = ws.actionPlans || [];
        const stLbl = { not_started: 'Belum Dimulai', in_progress: 'Berjalan', completed: 'Selesai', postponed: 'Ditunda' };
        return `
          <div class="sec-kicker">08 · RENCANA AKSI KELUARGA</div>
          <h2>Family Action Plan</h2>
          ${list.length === 0 ? '<p class="empty">Belum ada aktivitas action plan.</p>' : `
            <table>
              <thead><tr><th>Aktivitas</th><th>Penanggung Jawab</th><th>Mulai</th><th>Deadline</th><th>Status</th><th>Catatan</th></tr></thead>
              <tbody>
                ${list.map(function (t) {
                  return `<tr><td><strong>${e(t.task)}</strong><div class="sub">${e(t.description || '')}</div></td><td>${e(t.responsible || 'Bersama')}</td><td>${e(Finmate.Helpers.formatDateID(t.startDate))}</td><td>${e(Finmate.Helpers.formatDateID(t.deadline))}</td><td>${e(stLbl[t.status] || t.status)}</td><td>${e(t.notes || '—')}</td></tr>`;
                }).join('')}
              </tbody>
            </table>`}
        `;
      }

      case 'family-evaluation': {
        const list = ws.evaluations || [];
        return `
          <div class="sec-kicker">09 · EVALUASI &amp; REFLEKSI KELUARGA</div>
          <h2>Family Evaluation</h2>
          ${list.length === 0 ? '<p class="empty">Belum ada catatan evaluasi.</p>' : list.slice(0, 4).map(function (ev) {
            return `
              <div class="box" style="margin-bottom:10px;">
                <div class="val" style="margin-bottom:4px;">${e(ev.periodLabel)} (${e(ev.periodType)}) — ${e(Finmate.Helpers.formatDateID(ev.evaluationDate))}</div>
                ${ev.biggestAchievement ? `<div class="sub"><strong>Pencapaian Terbesar:</strong> ${e(ev.biggestAchievement)}</div>` : ''}
                ${ev.biggestChallenge ? `<div class="sub"><strong>Tantangan:</strong> ${e(ev.biggestChallenge)}</div>` : ''}
                ${ev.financialCondition ? `<div class="sub"><strong>Kondisi Keuangan:</strong> ${e(ev.financialCondition)}</div>` : ''}
                ${ev.gratitudeJournal ? `<div class="sub"><strong>Gratitude Journal:</strong> ${e(ev.gratitudeJournal)}</div>` : ''}
                ${ev.appreciationNotes ? `<div class="sub"><strong>Appreciation Notes:</strong> ${e(ev.appreciationNotes)}</div>` : ''}
                ${ev.nextPeriodPlanning ? `<div class="sub"><strong>Rencana Periode Berikutnya:</strong> ${e(ev.nextPeriodPlanning)}</div>` : ''}
              </div>
            `;
          }).join('')}
        `;
      }

      default:
        return '';
    }
  }

  function renderBlankModule(modId) {
    switch (modId) {
      case 'family-identity':
        return `
          <div class="sec-kicker">01 · WORKSHEET IDENTITAS KELUARGA</div>
          <h2>Family Identity</h2>
          <p class="guide">Isi profil singkat pasangan, nilai utama yang dipegang keluarga, serta visi &amp; misi bersama.</p>
          <div class="meta-grid">
            <div class="box"><div class="lbl">Nama Keluarga</div>${ruledLines(1)}</div>
            <div class="box"><div class="lbl">Tanggal Mulai Perencanaan</div>${ruledLines(1)}</div>
            <div class="box"><div class="lbl">Nama Suami &amp; Peran</div>${ruledLines(2)}</div>
            <div class="box"><div class="lbl">Nama Istri &amp; Peran</div>${ruledLines(2)}</div>
          </div>
          <div class="box" style="margin-top:10px;"><div class="lbl">Nilai-Nilai Utama Keluarga (Family Values)</div>${ruledLines(2)}</div>
          <div class="box" style="margin-top:10px;"><div class="lbl">Visi Keluarga — Gambaran masa depan keluarga 5–10 tahun lagi:</div>${ruledLines(3)}</div>
          <div class="box" style="margin-top:10px;"><div class="lbl">Misi Keluarga — Komitmen kebiasaan sehari-hari bersama:</div>${ruledLines(3)}</div>
        `;
      case 'vision-board':
        return `
          <div class="sec-kicker">02 · WORKSHEET VISION BOARD</div>
          <h2>Family Vision Board</h2>
          <p class="guide">Tuliskan impian rumah, kendaraan, kebebasan finansial, pendidikan, kesehatan, ibadah, dan liburan keluarga.</p>
          ${blankTable(['Impian Keluarga', 'Kategori', 'Target Tahun', 'Prioritas', 'Estimasi Biaya (Rp)'], 8)}
        `;
      case 'family-goals':
        return `
          <div class="sec-kicker">03 · WORKSHEET FAMILY GOALS</div>
          <h2>Family Goals (1, 3, 5 Tahun)</h2>
          <p class="guide">Tentukan target terukur beserta nominal, tenggat waktu, dan penanggung jawabnya.</p>
          ${blankTable(['Nama Target', 'Periode', 'Target (Rp)', 'Terkumpul (Rp)', 'Deadline', 'PJ'], 9)}
        `;
      case 'financial-planner':
        return `
          <div class="sec-kicker">04 · WORKSHEET PERENCANAAN KEUANGAN</div>
          <h2>Financial Planner</h2>
          <div class="box" style="margin-bottom:10px;"><div class="lbl">Target Penghasilan Keluarga / Bulan (Rp)</div>${ruledLines(1)}</div>
          ${blankTable(['Pos Keuangan (Dana Darurat / Tabungan / Investasi / Utang / Aset)', 'Target (Rp)', 'Saat Ini (Rp)', 'Tabungan/Bln (Rp)', 'Target Waktu'], 8)}
        `;
      case 'house-vehicle':
        return `
          <div class="sec-kicker">05 · WORKSHEET RUMAH &amp; KENDARAAN</div>
          <h2>House &amp; Vehicle Planner</h2>
          <p class="guide">Pisahkan harga aset, target DP, biaya tambahan (notaris/pajak), serta estimasi cicilan agar arus kas tetap sehat.</p>
          ${blankTable(['Nama Aset', 'Harga Target (Rp)', 'Target DP (Rp)', 'Biaya Tambahan', 'Tenor', 'Est. Cicilan/Bln'], 6)}
        `;
      case 'education-fund':
        return `
          <div class="sec-kicker">06 · WORKSHEET DANA PENDIDIKAN ANAK</div>
          <h2>Children Education Fund</h2>
          <p class="guide">Rencanakan biaya masuk TK, SD, SMP, SMA, hingga Perguruan Tinggi untuk setiap anak.</p>
          ${blankTable(['Nama Anak', 'Jenjang', 'Tahun Masuk', 'Estimasi Biaya (Rp)', 'Terkumpul (Rp)', 'Tabungan/Bln'], 8)}
        `;
      case 'worship-travel':
        return `
          <div class="sec-kicker">07 · WORKSHEET IBADAH &amp; LIBURAN</div>
          <h2>Worship &amp; Travel</h2>
          <p class="guide">Susun target Umrah, Haji, Sedekah, liburan keluarga, dan agenda quality time.</p>
          ${blankTable(['Nama Target', 'Kategori', 'Estimasi Biaya (Rp)', 'Terkumpul (Rp)', 'Target Tanggal', 'Persiapan'], 8)}
        `;
      case 'action-plan':
        return `
          <div class="sec-kicker">08 · WORKSHEET ACTION PLAN</div>
          <h2>Family Action Plan</h2>
          <p class="guide">Pecah target besar menjadi langkah mingguan/bulanan yang dapat langsung dieksekusi.</p>
          ${blankTable(['Aktivitas / Langkah Nyata', 'Terkait Goal', 'PJ', 'Deadline', 'Status'], 10)}
        `;
      case 'family-evaluation':
        return `
          <div class="sec-kicker">09 · WORKSHEET EVALUASI &amp; REFLEKSI</div>
          <h2>Family Evaluation</h2>
          <p class="guide">Luangkan waktu 15 menit bersama pasangan setiap akhir bulan/kuartal untuk refleksi bersama.</p>
          <div class="box" style="margin-bottom:8px;"><div class="lbl">1. Apa pencapaian terbesar keluarga periode ini?</div>${ruledLines(2)}</div>
          <div class="box" style="margin-bottom:8px;"><div class="lbl">2. Apa tantangan terbesar &amp; kondisi keuangan saat ini?</div>${ruledLines(2)}</div>
          <div class="box" style="margin-bottom:8px;"><div class="lbl">3. Family Gratitude Journal (Hal yang disyukuri):</div>${ruledLines(2)}</div>
          <div class="box" style="margin-bottom:8px;"><div class="lbl">4. Appreciation Notes untuk pasangan:</div>${ruledLines(2)}</div>
          <div class="box"><div class="lbl">5. Pelajaran &amp; fokus target periode berikutnya:</div>${ruledLines(2)}</div>
        `;
      default:
        return '';
    }
  }

  function buildHTML(options) {
    const opts = options || {};
    const mode = opts.mode === 'blank' ? 'blank' : 'filled';
    const ws = opts.workspace || Finmate.Store.state.workspace;
    const selectedIds = Array.isArray(opts.moduleIds) && opts.moduleIds.length > 0
      ? opts.moduleIds
      : MODULES.map(function (m) { return m.id; });

    const exportDate = Finmate.Helpers.formatDateID(Finmate.Helpers.todayISO());
    const familyName = mode === 'blank'
      ? '................................................'
      : ((ws && ws.familyIdentity && ws.familyIdentity.familyName) || 'Keluarga Kami');

    const totalPages = 1 + selectedIds.length;

    const pagesHtml = selectedIds.map(function (modId, idx) {
      const pageNum = idx + 2;
      const body = mode === 'blank' ? renderBlankModule(modId) : renderFilledModule(modId, ws);
      return `
        <section class="pdf-page page-break">
          <div class="page-head">
            <span>FINMATE – FAMILY GOAL PLANNER BY @ALERISKA</span>
            <span>${mode === 'blank' ? 'BLANK WORKSHEET' : e(familyName.toUpperCase())}</span>
          </div>
          <div class="page-body">${body}</div>
          <div class="page-foot">
            <span>Plan Together. Grow Together. Build Your Future.</span>
            <span>Halaman ${pageNum} dari ${totalPages}</span>
          </div>
        </section>
      `;
    }).join('');

    return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>FINMATE – ${mode === 'blank' ? 'Blank Worksheet' : e(familyName)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
      color: #343434;
      background: #F8F6F0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .pdf-page {
      width: 210mm;
      min-height: 277mm;
      margin: 0 auto 12px;
      background: #FFFFFF;
      padding: 14mm 14mm 16mm;
      display: flex;
      flex-direction: column;
      border: 1px solid #E2D9CA;
    }
    .cover-page {
      background: linear-gradient(160deg, #514438 0%, #3A3027 100%);
      color: #F8F6F0;
      justify-content: space-between;
      border: none;
    }
    .cover-monogram {
      width: 54px; height: 54px; border-radius: 14px;
      background: #F8F6F0; color: #514438;
      font-family: Georgia, serif; font-size: 28px; font-weight: 700;
      display: flex; align-items: center; justify-content: center;
      margin-bottom: 18px;
    }
    .cover-title { font-family: Georgia, serif; font-size: 38px; margin: 0 0 8px; letter-spacing: 0.04em; color: #F8F6F0; }
    .cover-sub { font-size: 15px; color: #E8DFD0; letter-spacing: 0.06em; text-transform: uppercase; }
    .cover-tagline { font-family: Georgia, serif; font-style: italic; font-size: 18px; color: #D8CEBF; margin-top: 24px; }
    .cover-card {
      background: rgba(248, 246, 240, 0.1);
      border: 1px solid rgba(232, 223, 208, 0.35);
      border-radius: 14px; padding: 18px 20px; margin-top: 32px;
    }
    .page-head {
      display: flex; justify-content: space-between; font-size: 10px;
      letter-spacing: 0.08em; color: #6E6A63; padding-bottom: 8px;
      border-bottom: 1px solid #E8DFD0; margin-bottom: 14px;
    }
    .page-body { flex: 1; }
    .page-foot {
      display: flex; justify-content: space-between; font-size: 10px;
      color: #6E6A63; padding-top: 8px; border-top: 1px solid #E8DFD0; margin-top: 16px;
    }
    .sec-kicker { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; color: #74795E; margin-bottom: 4px; }
    h2 { font-family: Georgia, serif; font-size: 22px; color: #514438; margin: 0 0 12px; }
    h3 { font-family: Georgia, serif; font-size: 15px; color: #514438; margin: 14px 0 8px; }
    .guide { font-size: 12px; color: #6E6A63; margin: 0 0 12px; }
    .empty { font-size: 12px; color: #6E6A63; font-style: italic; padding: 14px; background: #F8F6F0; border-radius: 8px; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .box { background: #F8F6F0; border: 1px solid #E8DFD0; border-radius: 8px; padding: 10px 12px; }
    .lbl { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #6E6A63; margin-bottom: 4px; }
    .val { font-size: 13px; font-weight: 600; color: #514438; }
    .sub { font-size: 11px; color: #6E6A63; margin-top: 2px; }
    .write-line { height: 24px; border-bottom: 1px dashed #B9AC99; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 6px; }
    th { background: #514438; color: #FFFFFF; text-align: left; padding: 7px 8px; font-weight: 600; }
    td { border: 1px solid #E2D9CA; padding: 6px 8px; vertical-align: top; }
    tbody tr:nth-child(even) td { background: #FAF8F4; }
    .num { text-align: right; white-space: nowrap; }
    .page-break { page-break-before: always; break-before: page; }
    @media print {
      body { background: #FFFFFF; }
      .pdf-page { width: auto; min-height: 266mm; margin: 0; border: none; padding: 0; }
    }
  </style>
</head>
<body>
  <section class="pdf-page cover-page">
    <div>
      <div style="margin-bottom: 18px;">${Finmate.UI && Finmate.UI.renderLogo ? Finmate.UI.renderLogo(58) : '<div class="cover-monogram">F</div>'}</div>
      <div class="cover-sub">${mode === 'blank' ? 'Printable Blank Worksheet · by @aleriska' : 'Family Goal Planner · by @aleriska'}</div>
      <h1 class="cover-title">FINMATE</h1>
      <div class="cover-tagline">“Plan Together. Grow Together. Build Your Future.”</div>
      <div class="cover-card">
        <div style="font-size:11px; text-transform:uppercase; letter-spacing:0.08em; color:#D8CEBF;">Nama Keluarga</div>
        <div style="font-family:Georgia, serif; font-size:22px; margin-top:6px;">${mode === 'blank' ? familyName : e(familyName)}</div>
        <div style="font-size:12px; color:#DDD4C7; margin-top:12px;">Tanggal Ekspor: ${e(exportDate)} · Total ${selectedIds.length} Modul</div>
      </div>
    </div>
    <div style="display:flex; justify-content:space-between; font-size:11px; color:#CFC4B4; border-top:1px solid rgba(232,223,208,0.25); padding-top:12px;">
      <span>FINMATE – Family Goal Planner by @aleriska</span>
      <span>Halaman 1 dari ${totalPages}</span>
    </div>
  </section>
  ${pagesHtml}
</body>
</html>`;
  }

  function printPDF(options) {
    const html = buildHTML(options);
    const win = global.open('', '_blank', 'width=900,height=720');
    if (!win) {
      return { ok: false, error: 'Popup diblokir browser. Izinkan popup untuk mencetak/menyimpan PDF.' };
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    setTimeout(function () {
      try {
        win.focus();
        win.print();
      } catch (err) {
        console.error('[FINMATE PDF] Print error:', err);
      }
    }, 300);
    return { ok: true };
  }

  Finmate.ExportPDF = {
    MODULES,
    buildHTML,
    printPDF
  };
})(window);
