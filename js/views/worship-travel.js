/* ==========================================================================
   FINMATE – Worship & Travel Planner View (Phase 3)
   Umrah, Haji, Sedekah, Ibadah Keluarga, Liburan, Quality Time, Experience
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;
  const Calc = Finmate.Calc;

  const CATEGORIES = [
    'Umrah',
    'Haji',
    'Sedekah',
    'Ibadah Keluarga',
    'Liburan Keluarga',
    'Quality Time',
    'Family Experience'
  ];

  let activeCategory = 'Semua';

  function inferPeriod(targetDate) {
    const months = Calc.calcRemainingMonths(targetDate);
    if (months <= 12) return '1_year';
    if (months <= 36) return '3_years';
    return '5_years';
  }

  function syncLinkedGoal(ws, wt) {
    if (!wt.linkedGoalId) return;
    const progress = Calc.calcProgress(wt.currentSavings, wt.estimatedCost);
    ws.goals = (ws.goals || []).map(function (g) {
      if (g.id !== wt.linkedGoalId) return g;
      return Object.assign({}, g, {
        title: wt.title,
        targetAmount: Calc.parseIDR(wt.estimatedCost),
        currentAmount: Calc.parseIDR(wt.currentSavings),
        deadline: wt.targetDate || g.deadline,
        status: progress >= 100 ? 'completed' : 'in_progress'
      });
    });
  }

  function render(state) {
    const list = Array.isArray(state.workspace.worshipTravel) ? state.workspace.worshipTravel : [];
    const filtered = activeCategory === 'Semua'
      ? list
      : list.filter(function (i) { return i.category === activeCategory; });

    let totalCost = 0;
    let totalSavings = 0;
    let totalMonthly = 0;

    list.forEach(function (item) {
      const m = Calc.calcGoalMetrics({
        targetAmount: item.estimatedCost,
        currentAmount: item.currentSavings,
        deadline: item.targetDate
      });
      totalCost += m.target;
      totalSavings += m.current;
      totalMonthly += m.monthlySavings;
    });

    const overallProgress = Calc.calcProgress(totalSavings, totalCost);

    return `
      <section class="module-visual-banner banner-worship">
        <div>
          <div class="module-visual-eyebrow">Perjalanan &amp; Kebersamaan</div>
          <h1 class="module-visual-title">Worship &amp; Travel</h1>
          <p class="module-visual-sub">Susun rencana Umrah, Haji, sedekah, liburan, dan quality time bermakna bersama keluarga.</p>
        </div>
        <button type="button" class="btn btn-secondary" id="btn-add-wt" style="background: rgba(255,255,255,0.94);">
          ${Finmate.UI.icon('plus', 15)} Tambah Rencana
        </button>
      </section>

      <section class="kpi-grid" style="margin-bottom: var(--space-6);">
        ${Finmate.UI.renderKpiCard({
          label: 'Total Rencana',
          value: String(list.length),
          meta: 'Ibadah, sedekah & liburan',
          icon: 'compass'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Total Estimasi Biaya',
          value: Calc.formatIDR(totalCost),
          meta: 'Akumulasi target biaya',
          icon: 'wallet'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Dana Terkumpul',
          value: Calc.formatIDR(totalSavings),
          meta: `Progress ${overallProgress}% · Sisa ${Calc.formatIDR(Calc.calcRemaining(totalCost, totalSavings))}`,
          progress: overallProgress,
          icon: 'sparkles'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Tabungan / Bulan',
          value: Calc.formatIDR(totalMonthly),
          meta: 'Berdasarkan target tanggal',
          icon: 'calendar'
        })}
      </section>

      <div class="filter-bar">
        <div class="tab-pills">
          <button type="button" class="tab-pill ${activeCategory === 'Semua' ? 'is-active' : ''}" data-wt-cat="Semua">
            Semua (${list.length})
          </button>
          ${CATEGORIES.map(function (cat) {
            const count = list.filter(function (i) { return i.category === cat; }).length;
            const active = activeCategory === cat ? 'is-active' : '';
            return `<button type="button" class="tab-pill ${active}" data-wt-cat="${e(cat)}">${e(cat)}${count > 0 ? ' (' + count + ')' : ''}</button>`;
          }).join('')}
        </div>
      </div>

      ${
        filtered.length > 0
          ? `<div class="goal-grid">
              ${filtered.map(function (item) { return renderWTCard(item, state.workspace); }).join('')}
            </div>`
          : `<div class="card">
              ${Finmate.UI.renderEmptyState({
                icon: 'compass',
                title: activeCategory === 'Semua' ? 'Belum ada rencana ibadah atau liburan' : `Belum ada rencana di kategori ${activeCategory}`,
                description: 'Tambahkan target Umrah, Haji, Sedekah rutin, liburan keluarga, atau agenda quality time.',
                actionHtml: '<button type="button" class="btn btn-primary" id="btn-add-wt-empty">Tambah Rencana Pertama</button>'
              })}
            </div>`
      }
    `;
  }

  function renderWTCard(item, ws) {
    const m = Calc.calcGoalMetrics({
      targetAmount: item.estimatedCost,
      currentAmount: item.currentSavings,
      deadline: item.targetDate
    });
    const isLinked = Boolean(item.linkedGoalId && (ws.goals || []).some(function (g) { return g.id === item.linkedGoalId; }));
    const prepItems = String(item.preparation || '')
      .split('\n')
      .map(function (l) { return l.trim(); })
      .filter(Boolean);

    return `
      <article class="goal-card">
        <div style="display:flex; justify-content: space-between; align-items: flex-start; gap: 10px;">
          <div>
            <div style="display:flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px;">
              <span class="badge badge-olive">${e(item.category || 'Umrah')}</span>
              ${isLinked ? '<span class="badge badge-success">Terhubung ke Goals</span>' : ''}
            </div>
            <h3 style="font-size: var(--text-lg);">${e(item.title)}</h3>
          </div>
          <span class="badge ${m.progress >= 100 ? 'badge-success' : 'badge'}">${m.progress}%</span>
        </div>

        <div>
          <div style="display:flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px;">
            <span class="text-xs fw-600 text-muted">Progress Dana</span>
            <span class="text-xs fw-700 text-brown">${e(Calc.formatIDR(m.current))} / ${e(Calc.formatIDR(m.target))}</span>
          </div>
          ${Finmate.UI.renderProgressBar(m.progress, true)}
        </div>

        <div class="goal-metrics-grid">
          <div>
            <div class="metric-cell-label">Sisa Biaya</div>
            <div class="metric-cell-value">${e(Calc.formatIDR(m.remaining))}</div>
          </div>
          <div>
            <div class="metric-cell-label">Tabungan / Bln</div>
            <div class="metric-cell-value">${e(Calc.formatIDR(m.monthlySavings))}</div>
          </div>
          <div>
            <div class="metric-cell-label">Target Tanggal</div>
            <div class="metric-cell-value">${e(item.targetDate ? Finmate.Helpers.formatDateID(item.targetDate) : '—')}</div>
          </div>
        </div>

        ${
          prepItems.length > 0
            ? `<div class="action-steps-box">
                 <div class="metric-cell-label" style="margin-bottom: 4px;">Persiapan</div>
                 ${prepItems.map(function (p) {
                   return `<div class="action-step-item"><span>•</span><span>${e(p)}</span></div>`;
                 }).join('')}
               </div>`
            : ''
        }

        <div style="display:flex; gap: 8px; flex-wrap: wrap; margin-top: auto; padding-top: 6px; border-top: 1px solid var(--color-border);">
          <button type="button" class="btn btn-olive btn-sm" data-topup-wt="${e(item.id)}">+ Tambah Dana</button>
          ${
            !isLinked
              ? `<button type="button" class="btn btn-secondary btn-sm" data-link-wt="${e(item.id)}">Hubungkan ke Goals</button>`
              : ''
          }
          <button type="button" class="btn btn-secondary btn-sm" data-edit-wt="${e(item.id)}">
            ${Finmate.UI.icon('edit', 14)} Edit
          </button>
          <button type="button" class="btn btn-danger btn-sm" style="margin-left:auto;" data-delete-wt="${e(item.id)}">
            ${Finmate.UI.icon('trash', 14)} Hapus
          </button>
        </div>
      </article>
    `;
  }

  function openWTModal(existing) {
    const isEdit = Boolean(existing);
    const item = existing || {
      title: '',
      category: activeCategory !== 'Semua' ? activeCategory : CATEGORIES[0],
      estimatedCost: 0,
      currentSavings: 0,
      targetDate: '',
      preparation: ''
    };

    Finmate.UI.openModal({
      title: isEdit ? 'Edit Rencana Ibadah / Perjalanan' : 'Tambah Rencana Ibadah / Perjalanan',
      bodyHtml: `
        <form id="wt-form" class="list-stack" novalidate>
          <div class="form-group">
            <label class="form-label" for="wt-title">Nama Target</label>
            <input class="form-control" id="wt-title" name="title" type="text" value="${e(item.title)}" placeholder="Contoh: Umrah Sekeluarga / Liburan Yogyakarta" required />
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="wt-cat">Kategori</label>
              <select class="form-control" id="wt-cat" name="category">
                ${CATEGORIES.map(function (c) {
                  return `<option value="${e(c)}" ${item.category === c ? 'selected' : ''}>${e(c)}</option>`;
                }).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="wt-date">Target Tanggal</label>
              <input class="form-control" id="wt-date" name="targetDate" type="date" value="${e(item.targetDate || '')}" />
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="wt-cost">Estimasi Biaya (Rp)</label>
              <input class="form-control" id="wt-cost" name="estimatedCost" type="number" min="0" step="250000" value="${Calc.parseIDR(item.estimatedCost)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="wt-savings">Dana Terkumpul (Rp)</label>
              <input class="form-control" id="wt-savings" name="currentSavings" type="number" min="0" step="250000" value="${Calc.parseIDR(item.currentSavings)}" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="wt-prep">Persiapan (1 baris = 1 poin)</label>
            <textarea class="form-control" id="wt-prep" name="preparation" placeholder="Buat/perpanjang paspor&#10;Vaksin & dokumen&#10;Riset biro perjalanan terpercaya">${e(item.preparation || '')}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="wt-form" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Simpan Rencana'}</button>
      `,
      onMount: function (modalRoot, close) {
        const form = modalRoot.querySelector('#wt-form');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const fd = new FormData(form);
          const title = String(fd.get('title') || '').trim();
          const estimatedCost = Calc.parseIDR(fd.get('estimatedCost'));
          const currentSavings = Calc.parseIDR(fd.get('currentSavings'));

          if (!title) {
            Finmate.Helpers.showToast('Nama target wajib diisi.', 'danger');
            return;
          }
          if (estimatedCost <= 0) {
            Finmate.Helpers.showToast('Estimasi biaya harus lebih dari Rp 0.', 'danger');
            return;
          }

          const payload = {
            id: isEdit ? item.id : Finmate.Helpers.generateId('wt'),
            title,
            category: String(fd.get('category') || CATEGORIES[0]),
            estimatedCost,
            currentSavings,
            targetDate: String(fd.get('targetDate') || ''),
            preparation: String(fd.get('preparation') || '').trim(),
            linkedGoalId: isEdit ? (item.linkedGoalId || null) : null
          };

          Finmate.Store.updateWorkspace(function (ws) {
            ws.worshipTravel = ws.worshipTravel || [];
            if (isEdit) {
              ws.worshipTravel = ws.worshipTravel.map(function (x) { return x.id === item.id ? payload : x; });
              syncLinkedGoal(ws, payload);
            } else {
              ws.worshipTravel.unshift(payload);
            }
          }, isEdit ? `Memperbarui rencana ${payload.category}: ${title}.` : `Menambahkan rencana ${payload.category}: ${title}.`);

          close();
          Finmate.Helpers.showToast(isEdit ? 'Rencana diperbarui.' : 'Rencana ditambahkan.', 'success');
        });
      }
    });
  }

  function openTopupModal(item) {
    Finmate.UI.openModal({
      title: 'Tambah Dana Ibadah / Perjalanan',
      bodyHtml: `
        <form id="wt-topup-form" class="list-stack" novalidate>
          <p class="text-sm text-muted"><strong>${e(item.title)}</strong> (${e(item.category)})</p>
          <p class="text-xs text-muted">Terkumpul: <strong>${e(Calc.formatIDR(item.currentSavings))}</strong> / ${e(Calc.formatIDR(item.estimatedCost))}</p>
          <div class="form-group">
            <label class="form-label" for="wt-add-amt">Nominal Tambahan (Rp)</label>
            <input class="form-control" id="wt-add-amt" name="addAmount" type="number" min="1" step="100000" placeholder="Contoh: 1000000" required />
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="wt-topup-form" class="btn btn-olive">Simpan Dana</button>
      `,
      onMount: function (modalRoot, close) {
        const form = modalRoot.querySelector('#wt-topup-form');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const add = Calc.parseIDR(new FormData(form).get('addAmount'));
          if (add <= 0) {
            Finmate.Helpers.showToast('Masukkan nominal lebih dari Rp 0.', 'danger');
            return;
          }
          Finmate.Store.updateWorkspace(function (ws) {
            ws.worshipTravel = (ws.worshipTravel || []).map(function (x) {
              if (x.id !== item.id) return x;
              const updated = Object.assign({}, x, { currentSavings: Calc.parseIDR(x.currentSavings) + add });
              syncLinkedGoal(ws, updated);
              return updated;
            });
          }, `Menambahkan ${Calc.formatIDR(add)} ke rencana ${item.title}.`);
          close();
          Finmate.Helpers.showToast('Dana berhasil diperbarui.', 'success');
        });
      }
    });
  }

  function linkToFamilyGoals(item) {
    const progress = Calc.calcProgress(item.currentSavings, item.estimatedCost);
    const goalCategory = ['Umrah', 'Haji', 'Sedekah', 'Ibadah Keluarga'].includes(item.category)
      ? 'Ibadah'
      : 'Liburan';

    Finmate.Store.updateWorkspace(function (ws) {
      ws.goals = ws.goals || [];
      if (item.linkedGoalId && ws.goals.some(function (g) { return g.id === item.linkedGoalId; })) return;
      const goalId = Finmate.Helpers.generateId('goal');
      ws.goals.unshift({
        id: goalId,
        period: inferPeriod(item.targetDate),
        title: item.title,
        category: goalCategory,
        description: `Terhubung otomatis dari Worship & Travel (${item.category}).`,
        targetAmount: Calc.parseIDR(item.estimatedCost),
        currentAmount: Calc.parseIDR(item.currentSavings),
        deadline: item.targetDate || '',
        priority: 'Sedang',
        responsible: 'Suami & Istri',
        actionSteps: String(item.preparation || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean),
        status: progress >= 100 ? 'completed' : 'in_progress',
        sourceRef: { module: 'worshipTravel', id: item.id }
      });
      ws.worshipTravel = (ws.worshipTravel || []).map(function (x) {
        return x.id === item.id ? Object.assign({}, x, { linkedGoalId: goalId }) : x;
      });
    }, `Menghubungkan ${item.title} ke Family Goals.`);
    Finmate.Helpers.showToast('Berhasil dihubungkan ke Family Goals.', 'success');
  }

  function confirmDelete(item) {
    Finmate.UI.openModal({
      title: 'Hapus Rencana',
      bodyHtml: `<p class="text-sm">Yakin ingin menghapus rencana <strong>${e(item.title)}</strong>?</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="button" class="btn btn-danger" id="btn-confirm-del-wt">Ya, Hapus</button>
      `,
      onMount: function (modalRoot, close) {
        modalRoot.querySelector('#btn-confirm-del-wt').addEventListener('click', function () {
          Finmate.Store.updateWorkspace(function (ws) {
            ws.worshipTravel = (ws.worshipTravel || []).filter(function (x) { return x.id !== item.id; });
          }, `Menghapus rencana ${item.category}: ${item.title}.`);
          close();
          Finmate.Helpers.showToast('Rencana telah dihapus.');
        });
      }
    });
  }

  function bindEvents(rootEl, rerender) {
    const addBtn = rootEl.querySelector('#btn-add-wt');
    if (addBtn) addBtn.addEventListener('click', function () { openWTModal(null); });

    const addEmpty = rootEl.querySelector('#btn-add-wt-empty');
    if (addEmpty) addEmpty.addEventListener('click', function () { openWTModal(null); });

    rootEl.querySelectorAll('[data-wt-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeCategory = btn.getAttribute('data-wt-cat');
        rerender();
      });
    });

    rootEl.querySelectorAll('[data-topup-wt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-topup-wt');
        const found = (Finmate.Store.state.workspace.worshipTravel || []).find(function (x) { return x.id === id; });
        if (found) openTopupModal(found);
      });
    });

    rootEl.querySelectorAll('[data-link-wt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-link-wt');
        const found = (Finmate.Store.state.workspace.worshipTravel || []).find(function (x) { return x.id === id; });
        if (found) linkToFamilyGoals(found);
      });
    });

    rootEl.querySelectorAll('[data-edit-wt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-edit-wt');
        const found = (Finmate.Store.state.workspace.worshipTravel || []).find(function (x) { return x.id === id; });
        if (found) openWTModal(found);
      });
    });

    rootEl.querySelectorAll('[data-delete-wt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-delete-wt');
        const found = (Finmate.Store.state.workspace.worshipTravel || []).find(function (x) { return x.id === id; });
        if (found) confirmDelete(found);
      });
    });
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.WorshipTravel = {
    CATEGORIES,
    render,
    bindEvents
  };
})(window);
