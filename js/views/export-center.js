/* ==========================================================================
   FINMATE – Export Center View (Phase 5)
   3 Cards: Download PDF, Download Excel (.xlsx), Backup & Restore (JSON)
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;

  let pdfMode = 'filled'; // filled | blank
  let pdfScope = 'all';   // all | custom
  let selectedPdfModules = Finmate.ExportPDF.MODULES.map(function (m) { return m.id; });
  let showPdfPreview = false;

  let excelScope = 'all'; // all | custom
  let selectedExcelSheets = Finmate.ExportExcel.SHEETS.map(function (s) { return s.id; });

  let statusNote = '';

  function render(state) {
    const ws = state.workspace;
    const todayStr = Finmate.Helpers.formatDateID(Finmate.Helpers.todayISO());

    const counts = {
      goals: (ws.goals || []).length,
      finance: (ws.financial && ws.financial.items ? ws.financial.items.length : 0),
      assets: (ws.assets || []).length,
      edu: (ws.educationFund || []).length,
      wt: (ws.worshipTravel || []).length,
      ap: (ws.actionPlans || []).length,
      evals: (ws.evaluations || []).length
    };

    return `
      ${Finmate.UI.renderPageHeader(
        'Export Center',
        'Unduh seluruh rencana keluarga Anda ke format PDF (A4), Excel (.xlsx), atau cadangan JSON dari sumber data yang sama.',
        `<span class="badge badge-olive">Tanggal Ekspor: ${e(todayStr)}</span>`
      )}

      ${statusNote ? `<div class="notice notice-olive" style="margin-bottom: var(--space-5);"><div>${e(statusNote)}</div></div>` : ''}

      <div class="vision-grid" style="align-items: start;">
        <!-- CARD 1: DOWNLOAD PDF -->
        <section class="card" style="display:flex; flex-direction:column; gap: var(--space-4);">
          <div>
            <span class="badge badge-olive" style="margin-bottom: 6px;">A4 Portrait · Print-Friendly</span>
            <h2 class="card-title">Download PDF</h2>
            <p class="card-subtitle">Cover FINMATE, header/footer, nomor halaman, dan pemisah halaman rapi.</p>
          </div>

          <div class="form-group">
            <label class="form-label" for="ec-pdf-mode">Jenis Dokumen PDF</label>
            <select class="form-control" id="ec-pdf-mode">
              <option value="filled" ${pdfMode === 'filled' ? 'selected' : ''}>Filled Planner (Terisi Data Keluarga)</option>
              <option value="blank" ${pdfMode === 'blank' ? 'selected' : ''}>Blank Worksheet (Template Kosong Siap Cetak)</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="ec-pdf-scope">Cakupan Ekspor</label>
            <select class="form-control" id="ec-pdf-scope">
              <option value="all" ${pdfScope === 'all' ? 'selected' : ''}>Seluruh Planner (9 Modul)</option>
              <option value="custom" ${pdfScope === 'custom' ? 'selected' : ''}>Pilih Modul Tertentu</option>
            </select>
          </div>

          ${
            pdfScope === 'custom'
              ? `<div class="card-subtle" style="padding: var(--space-3); display:flex; flex-direction:column; gap: 6px;">
                   ${Finmate.ExportPDF.MODULES.map(function (m) {
                     const checked = selectedPdfModules.includes(m.id) ? 'checked' : '';
                     return `<label class="text-xs" style="display:flex; align-items:center; gap: 8px; cursor:pointer;">
                       <input type="checkbox" data-pdf-mod="${m.id}" ${checked} />
                       <span>${e(m.label)}</span>
                     </label>`;
                   }).join('')}
                 </div>`
              : ''
          }

          <div style="display:flex; flex-direction:column; gap: 8px; margin-top: auto;">
            <button type="button" class="btn btn-secondary btn-block" id="btn-pdf-preview">
              ${showPdfPreview ? 'Tutup Preview PDF' : 'Preview PDF'}
            </button>
            <button type="button" class="btn btn-primary btn-block" id="btn-pdf-download">
              ${Finmate.UI.icon('download', 15)} Download / Cetak PDF
            </button>
          </div>
        </section>

        <!-- CARD 2: DOWNLOAD EXCEL (.xlsx) -->
        <section class="card" style="display:flex; flex-direction:column; gap: var(--space-4);">
          <div>
            <span class="badge badge-olive" style="margin-bottom: 6px;">Excel &amp; Google Sheets</span>
            <h2 class="card-title">Download Excel (.xlsx)</h2>
            <p class="card-subtitle">10 sheet lengkap dengan formula otomatis, format Rupiah, dropdown status &amp; conditional formatting.</p>
          </div>

          <div class="card-subtle" style="padding: var(--space-3);">
            <div class="text-xs fw-600 text-brown" style="margin-bottom: 4px;">Fitur Workbook Otomatis:</div>
            <div class="text-xs text-muted">• Summary Dashboard lintas sheet</div>
            <div class="text-xs text-muted">• Formula Sisa, Progress %, &amp; Total</div>
            <div class="text-xs text-muted">• Format Rupiah (IDR) &amp; sel siap edit</div>
          </div>

          <div class="form-group">
            <label class="form-label" for="ec-excel-scope">Cakupan Sheet</label>
            <select class="form-control" id="ec-excel-scope">
              <option value="all" ${excelScope === 'all' ? 'selected' : ''}>Seluruh 10 Sheet (Direkomendasikan)</option>
              <option value="custom" ${excelScope === 'custom' ? 'selected' : ''}>Pilih Sheet Tertentu</option>
            </select>
          </div>

          ${
            excelScope === 'custom'
              ? `<div class="card-subtle" style="padding: var(--space-3); display:flex; flex-direction:column; gap: 6px; max-height: 180px; overflow-y:auto;">
                   ${Finmate.ExportExcel.SHEETS.map(function (s) {
                     const checked = selectedExcelSheets.includes(s.id) ? 'checked' : '';
                     return `<label class="text-xs" style="display:flex; align-items:center; gap: 8px; cursor:pointer;">
                       <input type="checkbox" data-excel-sheet="${s.id}" ${checked} />
                       <span>${e(s.name)}</span>
                     </label>`;
                   }).join('')}
                 </div>`
              : ''
          }

          <div style="margin-top: auto;">
            <button type="button" class="btn btn-primary btn-block" id="btn-excel-download">
              ${Finmate.UI.icon('download', 15)} Download Excel (.xlsx)
            </button>
          </div>
        </section>

        <!-- CARD 3: BACKUP & RESTORE (JSON) -->
        <section class="card" style="display:flex; flex-direction:column; gap: var(--space-4);">
          <div>
            <span class="badge" style="margin-bottom: 6px;">JSON Workspace v${Finmate.Schema.SCHEMA_VERSION}</span>
            <h2 class="card-title">Backup &amp; Restore</h2>
            <p class="card-subtitle">Cadangkan seluruh data keluarga ke file JSON atau pulihkan dengan validasi struktur &amp; konfirmasi.</p>
          </div>

          <div class="card-subtle" style="padding: var(--space-3);">
            <div class="text-xs fw-600 text-brown" style="margin-bottom: 4px;">Ringkasan Data Saat Ini:</div>
            <div class="text-xs text-muted">
              ${counts.goals} Goals · ${counts.finance} Pos Keuangan · ${counts.assets} Aset · ${counts.edu} Pendidikan · ${counts.wt} Ibadah/Travel · ${counts.ap} Action Plan · ${counts.evals} Evaluasi
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap: 8px; margin-top: auto;">
            <button type="button" class="btn btn-primary btn-block" id="btn-ec-backup">
              ${Finmate.UI.icon('download', 15)} Export Backup JSON
            </button>
            <label class="btn btn-secondary btn-block" style="cursor:pointer;">
              Import &amp; Restore Backup JSON
              <input type="file" id="input-ec-restore" accept="application/json" style="display:none;" />
            </label>
          </div>
        </section>
      </div>

      ${
        showPdfPreview
          ? `<section class="card" style="margin-top: var(--space-6);">
               <div class="card-header">
                 <div>
                   <h3 class="card-title">Preview Dokumen PDF (${pdfMode === 'blank' ? 'Blank Worksheet' : 'Filled Planner'})</h3>
                   <p class="card-subtitle">Tampilan pratinjau A4 sebelum dicetak atau disimpan sebagai PDF.</p>
                 </div>
                 <div style="display:flex; gap: 8px;">
                   <button type="button" class="btn btn-primary btn-sm" id="btn-pdf-download-inline">Cetak / Simpan PDF</button>
                   <button type="button" class="btn btn-secondary btn-sm" id="btn-close-preview">Tutup</button>
                 </div>
               </div>
               <div style="border: 1px solid var(--color-border); border-radius: var(--radius-md); overflow:hidden; background: #EFECE6;">
                 <iframe id="pdf-preview-frame" title="Preview PDF FINMATE" style="width:100%; height: 640px; border:0;"></iframe>
               </div>
             </section>`
          : ''
      }
    `;
  }

  function openRestoreConfirmModal(rawText, validation) {
    const m = validation.meta;
    Finmate.UI.openModal({
      title: 'Konfirmasi Pulihkan Data (Restore)',
      bodyHtml: `
        <div class="list-stack">
          <div class="notice notice-warning">
            <div><strong>Perhatian:</strong> Proses restore akan mengganti data workspace keluarga yang sedang aktif saat ini dengan isi file backup berikut.</div>
          </div>
          <div class="card-subtle" style="padding: var(--space-4);">
            <div class="text-sm fw-700 text-brown">${e(m.familyName)}</div>
            <div class="text-xs text-muted" style="margin-top: 4px;">
              Versi Skema: v${m.schemaVersion} · Tanggal Backup: ${e(m.exportedAt ? Finmate.Helpers.formatDateID(m.exportedAt) : '—')}
            </div>
            <div class="text-xs text-muted" style="margin-top: 4px;">
              Isi Backup: ${m.goalsCount} Goals · ${m.financeCount} Pos Keuangan · ${m.assetsCount} Aset · ${m.evalCount} Evaluasi
            </div>
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="button" class="btn btn-primary" id="btn-confirm-restore">Ya, Pulihkan Data</button>
      `,
      onMount: function (modalRoot, close) {
        modalRoot.querySelector('#btn-confirm-restore').addEventListener('click', function () {
          const res = Finmate.Storage.importWorkspaceJSON(
            rawText,
            Finmate.Store.state.workspace.workspaceId
          );
          if (!res.ok) {
            Finmate.Helpers.showToast(res.error, 'danger');
            close();
            return;
          }
          statusNote = `Restore berhasil dilakukan dari backup "${m.familyName}" pada ${Finmate.Helpers.formatDateID(Finmate.Helpers.todayISO())}.`;
          Finmate.Store.replaceWorkspace(res.workspace, `Memulihkan data keluarga dari backup JSON (${m.familyName}).`);
          close();
          Finmate.Helpers.showToast('Data keluarga berhasil dipulihkan!', 'success');
        });
      }
    });
  }

  function getActivePdfModuleIds() {
    return pdfScope === 'all'
      ? Finmate.ExportPDF.MODULES.map(function (m) { return m.id; })
      : selectedPdfModules;
  }

  function getActiveExcelSheetIds() {
    return excelScope === 'all'
      ? Finmate.ExportExcel.SHEETS.map(function (s) { return s.id; })
      : selectedExcelSheets;
  }

  function bindEvents(rootEl, rerender) {
    const modeSel = rootEl.querySelector('#ec-pdf-mode');
    if (modeSel) {
      modeSel.addEventListener('change', function () {
        pdfMode = modeSel.value;
        rerender();
      });
    }

    const pdfScopeSel = rootEl.querySelector('#ec-pdf-scope');
    if (pdfScopeSel) {
      pdfScopeSel.addEventListener('change', function () {
        pdfScope = pdfScopeSel.value;
        rerender();
      });
    }

    rootEl.querySelectorAll('[data-pdf-mod]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        const id = cb.getAttribute('data-pdf-mod');
        if (cb.checked) {
          if (!selectedPdfModules.includes(id)) selectedPdfModules.push(id);
        } else {
          selectedPdfModules = selectedPdfModules.filter(function (x) { return x !== id; });
        }
        if (showPdfPreview) rerender();
      });
    });

    const previewBtn = rootEl.querySelector('#btn-pdf-preview');
    if (previewBtn) {
      previewBtn.addEventListener('click', function () {
        if (getActivePdfModuleIds().length === 0) {
          Finmate.Helpers.showToast('Pilih minimal 1 modul untuk PDF.', 'danger');
          return;
        }
        showPdfPreview = !showPdfPreview;
        rerender();
      });
    }

    const closePrev = rootEl.querySelector('#btn-close-preview');
    if (closePrev) {
      closePrev.addEventListener('click', function () {
        showPdfPreview = false;
        rerender();
      });
    }

    const runPrint = function () {
      const mods = getActivePdfModuleIds();
      if (mods.length === 0) {
        Finmate.Helpers.showToast('Pilih minimal 1 modul untuk diekspor ke PDF.', 'danger');
        return;
      }
      const res = Finmate.ExportPDF.printPDF({
        mode: pdfMode,
        moduleIds: mods,
        workspace: Finmate.Store.state.workspace
      });
      if (!res.ok) {
        Finmate.Helpers.showToast(res.error, 'danger');
        return;
      }
      statusNote = `PDF (${pdfMode === 'blank' ? 'Blank Worksheet' : 'Filled Planner'}, ${mods.length} modul) siap dicetak / disimpan.`;
      Finmate.Helpers.showToast('Jendela cetak PDF dibuka. Pilih "Save as PDF".', 'success');
    };

    const pdfDlBtn = rootEl.querySelector('#btn-pdf-download');
    if (pdfDlBtn) pdfDlBtn.addEventListener('click', runPrint);

    const pdfDlInline = rootEl.querySelector('#btn-pdf-download-inline');
    if (pdfDlInline) pdfDlInline.addEventListener('click', runPrint);

    // Populate iframe preview if open
    const iframe = rootEl.querySelector('#pdf-preview-frame');
    if (iframe && showPdfPreview) {
      const html = Finmate.ExportPDF.buildHTML({
        mode: pdfMode,
        moduleIds: getActivePdfModuleIds(),
        workspace: Finmate.Store.state.workspace
      });
      iframe.srcdoc = html;
    }

    // Excel events
    const excelScopeSel = rootEl.querySelector('#ec-excel-scope');
    if (excelScopeSel) {
      excelScopeSel.addEventListener('change', function () {
        excelScope = excelScopeSel.value;
        rerender();
      });
    }

    rootEl.querySelectorAll('[data-excel-sheet]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        const id = cb.getAttribute('data-excel-sheet');
        if (cb.checked) {
          if (!selectedExcelSheets.includes(id)) selectedExcelSheets.push(id);
        } else {
          selectedExcelSheets = selectedExcelSheets.filter(function (x) { return x !== id; });
        }
      });
    });

    const excelDlBtn = rootEl.querySelector('#btn-excel-download');
    if (excelDlBtn) {
      excelDlBtn.addEventListener('click', function () {
        const sheets = getActiveExcelSheetIds();
        if (sheets.length === 0) {
          Finmate.Helpers.showToast('Pilih minimal 1 sheet Excel.', 'danger');
          return;
        }
        try {
          const res = Finmate.ExportExcel.downloadExcel({
            sheetIds: sheets,
            workspace: Finmate.Store.state.workspace
          });
          statusNote = `File Excel (.xlsx) dengan ${res.sheetCount} sheet berhasil diunduh.`;
          Finmate.Helpers.showToast(`Excel (${res.sheetCount} sheet) berhasil diunduh.`, 'success');
          rerender();
        } catch (err) {
          console.error('[FINMATE Excel]', err);
          Finmate.Helpers.showToast('Gagal membuat file Excel.', 'danger');
        }
      });
    }

    // Backup & Restore events
    const backupBtn = rootEl.querySelector('#btn-ec-backup');
    if (backupBtn) {
      backupBtn.addEventListener('click', function () {
        const json = Finmate.Storage.exportWorkspaceJSON(Finmate.Store.state.workspace);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `FINMATE-Backup-${Finmate.Helpers.todayISO()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        statusNote = `Backup JSON berhasil diunduh pada ${Finmate.Helpers.formatDateID(Finmate.Helpers.todayISO())}.`;
        Finmate.Helpers.showToast('Backup JSON berhasil diunduh.', 'success');
        rerender();
      });
    }

    const restoreInput = rootEl.querySelector('#input-ec-restore');
    if (restoreInput) {
      restoreInput.addEventListener('change', function () {
        const file = restoreInput.files && restoreInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () {
          const check = Finmate.Storage.validateBackupJSON(reader.result);
          if (!check.ok) {
            Finmate.Helpers.showToast(check.error, 'danger');
            restoreInput.value = '';
            return;
          }
          openRestoreConfirmModal(reader.result, check);
          restoreInput.value = '';
        };
        reader.onerror = function () {
          Finmate.Helpers.showToast('Gagal membaca file backup.', 'danger');
        };
        reader.readAsText(file);
      });
    }
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.ExportCenter = {
    render,
    bindEvents
  };
})(window);
