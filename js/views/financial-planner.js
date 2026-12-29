/* ==========================================================================
   FINMATE – Financial Planner View (Phase 2)
   Income target, emergency fund, savings, investment, debt, asset, passive income
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;
  const Calc = Finmate.Calc;

  const CATEGORIES = [
    'Dana Darurat',
    'Tabungan',
    'Investasi',
    'Pelunasan Utang',
    'Target Aset',
    'Passive Income'
  ];

  let activeCategory = 'Semua';

  function render(state) {
    const fin = state.workspace.financial || { monthlyIncomeTarget: 0, items: [] };
    const incomeTarget = Calc.parseIDR(fin.monthlyIncomeTarget);
    const items = Array.isArray(fin.items) ? fin.items : [];

    const filtered = activeCategory === 'Semua'
      ? items
      : items.filter(function (i) { return i.category === activeCategory; });

    let totalTarget = 0;
    let totalCurrent = 0;
    let totalMonthlyReq = 0;

    items.forEach(function (item) {
      const m = Calc.calcGoalMetrics(item);
      totalTarget += m.target;
      totalCurrent += m.current;
      totalMonthlyReq += m.monthlySavings;
    });

    const overallProgress = Calc.calcProgress(totalCurrent, totalTarget);
    const incomeRatio = incomeTarget > 0 ? Calc.calcProgress(totalMonthlyReq, incomeTarget) : 0;

    return `
      ${Finmate.UI.renderPageHeader(
        'Financial Planner',
        'Rencanakan penghasilan keluarga, dana darurat, tabungan, investasi, pelunasan utang, aset, dan passive income.',
        `<button type="button" class="btn btn-primary" id="btn-add-finance">
           ${Finmate.UI.icon('plus', 15)} Tambah Pos Keuangan
         </button>`
      )}

      <!-- Monthly Family Income Target Banner -->
      <form id="income-target-form" class="income-banner" novalidate>
        <div style="flex:1; min-width: 220px;">
          <div class="income-banner-eyebrow">Target Penghasilan Keluarga / Bulan</div>
          <div class="font-serif text-xl fw-700 text-brown" style="margin-top: 2px;">
            ${e(Calc.formatIDR(incomeTarget))}
          </div>
          <p class="text-xs text-muted" style="margin-top: 4px;">
            ${
              incomeTarget > 0
                ? `Alokasi kebutuhan tabungan bulanan saat ini: ${incomeRatio}% dari target penghasilan.`
                : 'Tetapkan target penghasilan bulanan keluarga untuk mengukur rasio tabungan ideal.'
            }
          </p>
        </div>
        <div style="display:flex; gap: 8px; align-items: flex-end; flex-wrap: wrap;">
          <div class="form-group">
            <label class="form-label" for="fin-income-input">Ubah Target Penghasilan (Rp)</label>
            <input class="form-control" id="fin-income-input" name="monthlyIncomeTarget" type="number" min="0" step="500000"
              value="${incomeTarget}" placeholder="Contoh: 15000000" style="min-width: 210px;" />
          </div>
          <button type="submit" class="btn btn-secondary">Simpan Target</button>
        </div>
      </form>

      <!-- KPI Cards -->
      <section class="kpi-grid" style="margin-bottom: var(--space-6);">
        ${Finmate.UI.renderKpiCard({
          label: 'Total Target Finansial',
          value: Calc.formatIDR(totalTarget),
          meta: `${items.length} pos perencanaan aktif`,
          icon: 'wallet'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Dana Terkumpul',
          value: Calc.formatIDR(totalCurrent),
          meta: `Progress total ${overallProgress}%`,
          progress: overallProgress,
          icon: 'sparkles'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Sisa Target',
          value: Calc.formatIDR(Calc.calcRemaining(totalTarget, totalCurrent)),
          meta: 'Belum terpenuhi',
          icon: 'target'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Kebutuhan Tabungan / Bln',
          value: Calc.formatIDR(totalMonthlyReq),
          meta: incomeTarget > 0 ? `${incomeRatio}% dari target penghasilan` : 'Berdasarkan deadline tiap pos',
          icon: 'calendar'
        })}
      </section>

      <!-- Category Filter -->
      <div class="filter-bar">
        <div class="tab-pills">
          <button type="button" class="tab-pill ${activeCategory === 'Semua' ? 'is-active' : ''}" data-fin-cat="Semua">
            Semua (${items.length})
          </button>
          ${CATEGORIES.map(function (cat) {
            const count = items.filter(function (i) { return i.category === cat; }).length;
            const active = activeCategory === cat ? 'is-active' : '';
            return `<button type="button" class="tab-pill ${active}" data-fin-cat="${e(cat)}">${e(cat)}${count > 0 ? ' (' + count + ')' : ''}</button>`;
          }).join('')}
        </div>
      </div>

      ${
        filtered.length > 0
          ? `<div class="goal-grid">
              ${filtered.map(renderFinanceCard).join('')}
            </div>`
          : `<div class="card">
              ${Finmate.UI.renderEmptyState({
                icon: 'wallet',
                title: activeCategory === 'Semua' ? 'Belum ada pos perencanaan keuangan' : `Belum ada pos untuk kategori ${activeCategory}`,
                description: 'Tambahkan target Dana Darurat, Tabungan, Investasi, Pelunasan Utang, Target Aset, atau Passive Income.',
                actionHtml: '<button type="button" class="btn btn-primary" id="btn-add-finance-empty">Tambah Pos Keuangan</button>'
              })}
            </div>`
      }
    `;
  }

  function renderFinanceCard(item) {
    const m = Calc.calcGoalMetrics(item);

    return `
      <article class="goal-card">
        <div style="display:flex; justify-content: space-between; align-items: flex-start; gap: 10px;">
          <div>
            <span class="badge badge-olive" style="margin-bottom: 6px;">${e(item.category || 'Tabungan')}</span>
            <h3 style="font-size: var(--text-lg);">${e(item.title)}</h3>
          </div>
          <span class="badge ${m.progress >= 100 ? 'badge-success' : 'badge'}">${m.progress}%</span>
        </div>

        ${item.notes ? `<p class="text-sm text-muted">${e(item.notes)}</p>` : ''}

        <div>
          ${Finmate.UI.renderProgressBar(m.progress, true)}
          <div style="display:flex; justify-content: space-between; margin-top: 6px;" class="text-xs text-muted">
            <span>Terkumpul: <strong>${e(Calc.formatIDR(m.current))}</strong></span>
            <span>Target: <strong>${e(Calc.formatIDR(m.target))}</strong></span>
          </div>
        </div>

        <div class="goal-metrics-grid">
          <div>
            <div class="metric-cell-label">Sisa Target</div>
            <div class="metric-cell-value">${e(Calc.formatIDR(m.remaining))}</div>
          </div>
          <div>
            <div class="metric-cell-label">Tabungan / Bln</div>
            <div class="metric-cell-value">${e(Calc.formatIDR(m.monthlySavings))}</div>
          </div>
          <div>
            <div class="metric-cell-label">Target Waktu</div>
            <div class="metric-cell-value">${e(item.deadline ? Finmate.Helpers.formatDateID(item.deadline) : '—')}</div>
          </div>
        </div>

        <div style="display:flex; gap: 8px; flex-wrap: wrap; margin-top: auto; padding-top: 6px; border-top: 1px solid var(--color-border);">
          <button type="button" class="btn btn-olive btn-sm" data-topup-fin="${e(item.id)}">
            + Tambah Dana
          </button>
          <button type="button" class="btn btn-secondary btn-sm" data-edit-fin="${e(item.id)}">
            ${Finmate.UI.icon('edit', 14)} Edit
          </button>
          <button type="button" class="btn btn-danger btn-sm" style="margin-left:auto;" data-delete-fin="${e(item.id)}">
            ${Finmate.UI.icon('trash', 14)} Hapus
          </button>
        </div>
      </article>
    `;
  }

  function openFinanceModal(existing) {
    const isEdit = Boolean(existing);
    const item = existing || {
      title: '',
      category: activeCategory !== 'Semua' ? activeCategory : CATEGORIES[0],
      targetAmount: 0,
      currentAmount: 0,
      deadline: '',
      notes: ''
    };

    Finmate.UI.openModal({
      title: isEdit ? 'Edit Pos Keuangan' : 'Tambah Pos Keuangan',
      bodyHtml: `
        <form id="finance-form" class="list-stack" novalidate>
          <div class="form-group">
            <label class="form-label" for="fin-title">Nama Pos Keuangan</label>
            <input class="form-control" id="fin-title" name="title" type="text" value="${e(item.title)}" placeholder="Contoh: Dana Darurat 6 Bulan" required />
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="fin-category">Kategori</label>
              <select class="form-control" id="fin-category" name="category">
                ${CATEGORIES.map(function (c) {
                  return `<option value="${e(c)}" ${item.category === c ? 'selected' : ''}>${e(c)}</option>`;
                }).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="fin-deadline">Target Tanggal</label>
              <input class="form-control" id="fin-deadline" name="deadline" type="date" value="${e(item.deadline || '')}" />
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="fin-target">Target Nominal (Rp)</label>
              <input class="form-control" id="fin-target" name="targetAmount" type="number" min="0" step="100000" value="${Calc.parseIDR(item.targetAmount)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="fin-current">Nominal Saat Ini (Rp)</label>
              <input class="form-control" id="fin-current" name="currentAmount" type="number" min="0" step="100000" value="${Calc.parseIDR(item.currentAmount)}" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="fin-notes">Catatan / Instrumen</label>
            <textarea class="form-control" id="fin-notes" name="notes" style="min-height: 75px;" placeholder="Contoh: Reksa dana pasar uang / rekening terpisah">${e(item.notes || '')}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="finance-form" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Simpan Pos'}</button>
      `,
      onMount: function (modalRoot, close) {
        const form = modalRoot.querySelector('#finance-form');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const fd = new FormData(form);
          const title = String(fd.get('title') || '').trim();
          const targetAmount = Calc.parseIDR(fd.get('targetAmount'));
          const currentAmount = Calc.parseIDR(fd.get('currentAmount'));

          if (!title) {
            Finmate.Helpers.showToast('Nama pos keuangan wajib diisi.', 'danger');
            return;
          }
          if (targetAmount <= 0) {
            Finmate.Helpers.showToast('Target nominal harus lebih dari Rp 0.', 'danger');
            return;
          }

          const payload = {
            id: isEdit ? item.id : Finmate.Helpers.generateId('fin'),
            title,
            category: String(fd.get('category') || CATEGORIES[0]),
            targetAmount,
            currentAmount,
            deadline: String(fd.get('deadline') || ''),
            notes: String(fd.get('notes') || '').trim()
          };

          Finmate.Store.updateWorkspace(function (ws) {
            ws.financial = ws.financial || { monthlyIncomeTarget: 0, items: [] };
            ws.financial.items = ws.financial.items || [];
            if (isEdit) {
              ws.financial.items = ws.financial.items.map(function (x) {
                return x.id === item.id ? payload : x;
              });
            } else {
              ws.financial.items.unshift(payload);
            }
          }, isEdit ? `Memperbarui pos keuangan: ${title}.` : `Menambahkan pos keuangan: ${title}.`);

          close();
          Finmate.Helpers.showToast(isEdit ? 'Pos keuangan diperbarui.' : 'Pos keuangan berhasil ditambahkan.', 'success');
        });
      }
    });
  }

  function openTopupModal(item) {
    Finmate.UI.openModal({
      title: 'Tambah Dana Pos Keuangan',
      bodyHtml: `
        <form id="fin-topup-form" class="list-stack" novalidate>
          <p class="text-sm text-muted">Pos: <strong>${e(item.title)}</strong> (${e(item.category)})</p>
          <p class="text-xs text-muted">Saat ini: <strong>${e(Calc.formatIDR(item.currentAmount))}</strong> / ${e(Calc.formatIDR(item.targetAmount))}</p>
          <div class="form-group">
            <label class="form-label" for="fin-add-amt">Nominal Tambahan (Rp)</label>
            <input class="form-control" id="fin-add-amt" name="addAmount" type="number" min="1" step="50000" placeholder="Contoh: 1500000" required />
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="fin-topup-form" class="btn btn-olive">Simpan Tambahan</button>
      `,
      onMount: function (modalRoot, close) {
        const form = modalRoot.querySelector('#fin-topup-form');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const fd = new FormData(form);
          const add = Calc.parseIDR(fd.get('addAmount'));
          if (add <= 0) {
            Finmate.Helpers.showToast('Nominal tambahan harus lebih dari Rp 0.', 'danger');
            return;
          }
          Finmate.Store.updateWorkspace(function (ws) {
            ws.financial.items = (ws.financial.items || []).map(function (x) {
              if (x.id !== item.id) return x;
              return Object.assign({}, x, { currentAmount: Calc.parseIDR(x.currentAmount) + add });
            });
          }, `Menambahkan ${Calc.formatIDR(add)} ke pos ${item.title}.`);

          close();
          Finmate.Helpers.showToast('Dana pos keuangan diperbarui.', 'success');
        });
      }
    });
  }

  function confirmDelete(item) {
    Finmate.UI.openModal({
      title: 'Hapus Pos Keuangan',
      bodyHtml: `<p class="text-sm">Yakin ingin menghapus pos <strong>${e(item.title)}</strong>?</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="button" class="btn btn-danger" id="btn-confirm-del-fin">Ya, Hapus</button>
      `,
      onMount: function (modalRoot, close) {
        modalRoot.querySelector('#btn-confirm-del-fin').addEventListener('click', function () {
          Finmate.Store.updateWorkspace(function (ws) {
            ws.financial.items = (ws.financial.items || []).filter(function (x) { return x.id !== item.id; });
          }, `Menghapus pos keuangan: ${item.title}.`);
          close();
          Finmate.Helpers.showToast('Pos keuangan dihapus.');
        });
      }
    });
  }

  function bindEvents(rootEl, rerender) {
    const incomeForm = rootEl.querySelector('#income-target-form');
    if (incomeForm) {
      incomeForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        const fd = new FormData(incomeForm);
        const val = Calc.parseIDR(fd.get('monthlyIncomeTarget'));
        Finmate.Store.updateWorkspace(function (ws) {
          ws.financial = ws.financial || { monthlyIncomeTarget: 0, items: [] };
          ws.financial.monthlyIncomeTarget = val;
        }, `Memperbarui target penghasilan keluarga menjadi ${Calc.formatIDR(val)}/bulan.`);
        Finmate.Helpers.showToast('Target penghasilan keluarga disimpan.', 'success');
      });
    }

    const addBtn = rootEl.querySelector('#btn-add-finance');
    if (addBtn) addBtn.addEventListener('click', function () { openFinanceModal(null); });

    const emptyAddBtn = rootEl.querySelector('#btn-add-finance-empty');
    if (emptyAddBtn) emptyAddBtn.addEventListener('click', function () { openFinanceModal(null); });

    rootEl.querySelectorAll('[data-fin-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeCategory = btn.getAttribute('data-fin-cat');
        rerender();
      });
    });

    rootEl.querySelectorAll('[data-topup-fin]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-topup-fin');
        const found = ((Finmate.Store.state.workspace.financial || {}).items || []).find(function (x) { return x.id === id; });
        if (found) openTopupModal(found);
      });
    });

    rootEl.querySelectorAll('[data-edit-fin]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-edit-fin');
        const found = ((Finmate.Store.state.workspace.financial || {}).items || []).find(function (x) { return x.id === id; });
        if (found) openFinanceModal(found);
      });
    });

    rootEl.querySelectorAll('[data-delete-fin]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-delete-fin');
        const found = ((Finmate.Store.state.workspace.financial || {}).items || []).find(function (x) { return x.id === id; });
        if (found) confirmDelete(found);
      });
    });
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.FinancialPlanner = {
    CATEGORIES,
    render,
    bindEvents
  };
})(window);
