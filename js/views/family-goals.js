/* ==========================================================================
   FINMATE – Family Goals View (Phase 2)
   1-Year, 3-Year, 5-Year Goals with automatic progress & savings calculation
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;
  const Calc = Finmate.Calc;

  const PERIODS = [
    { id: 'all', label: 'Semua Periode' },
    { id: '1_year', label: '1 Tahun' },
    { id: '3_years', label: '3 Tahun' },
    { id: '5_years', label: '5 Tahun' }
  ];

  const CATEGORIES = [
    'Keuangan',
    'Rumah & Aset',
    'Pendidikan',
    'Ibadah',
    'Liburan',
    'Kesehatan',
    'Karier & Bisnis',
    'Keluarga'
  ];

  const STATUS_MAP = {
    not_started: { label: 'Belum Mulai', cls: 'badge' },
    in_progress: { label: 'Berjalan', cls: 'badge-warning' },
    completed: { label: 'Tercapai', cls: 'badge-success' }
  };

  let filterPeriod = 'all';
  let filterCategory = 'all';
  let filterStatus = 'all';

  function periodLabel(period) {
    const found = PERIODS.find(function (p) { return p.id === period; });
    return found ? found.label : '1 Tahun';
  }

  function resolveStatus(goal, progress) {
    if (goal.status === 'completed' || progress >= 100) return 'completed';
    if (goal.status === 'not_started' && Calc.parseIDR(goal.currentAmount) === 0) return 'not_started';
    return 'in_progress';
  }

  function render(state) {
    const goals = Array.isArray(state.workspace.goals) ? state.workspace.goals : [];

    const filtered = goals.filter(function (g) {
      const m = Calc.calcGoalMetrics(g);
      const st = resolveStatus(g, m.progress);
      if (filterPeriod !== 'all' && g.period !== filterPeriod) return false;
      if (filterCategory !== 'all' && g.category !== filterCategory) return false;
      if (filterStatus !== 'all' && st !== filterStatus) return false;
      return true;
    });

    const totalTarget = goals.reduce(function (s, g) { return s + Calc.parseIDR(g.targetAmount); }, 0);
    const totalCurrent = goals.reduce(function (s, g) { return s + Calc.parseIDR(g.currentAmount); }, 0);
    const completedCount = goals.filter(function (g) {
      return resolveStatus(g, Calc.calcProgress(g.currentAmount, g.targetAmount)) === 'completed';
    }).length;
    const overallPct = Calc.calcProgress(totalCurrent, totalTarget);

    return `
      ${Finmate.UI.renderPageHeader(
        'Family Goals',
        'Susun target 1, 3, dan 5 tahun keluarga lengkap dengan tenggat waktu, langkah aksi, dan progress otomatis.',
        `<button type="button" class="btn btn-primary" id="btn-add-goal">
           ${Finmate.UI.icon('plus', 15)} Tambah Goal
         </button>`
      )}

      <section class="kpi-grid" style="margin-bottom: var(--space-6);">
        ${Finmate.UI.renderKpiCard({
          label: 'Total Goals',
          value: String(goals.length),
          meta: `${completedCount} tercapai · ${Math.max(0, goals.length - completedCount)} aktif`,
          icon: 'target'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Total Target Dana',
          value: Calc.formatIDR(totalTarget),
          meta: 'Seluruh periode 1–5 tahun',
          icon: 'wallet'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Dana Terkumpul',
          value: Calc.formatIDR(totalCurrent),
          meta: `${overallPct}% dari total target`,
          progress: overallPct,
          icon: 'sparkles'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Sisa Target',
          value: Calc.formatIDR(Calc.calcRemaining(totalTarget, totalCurrent)),
          meta: 'Diperbarui otomatis',
          icon: 'check'
        })}
      </section>

      <div class="filter-bar">
        <div class="tab-pills">
          ${PERIODS.map(function (p) {
            const active = filterPeriod === p.id ? 'is-active' : '';
            return `<button type="button" class="tab-pill ${active}" data-goal-period="${p.id}">${e(p.label)}</button>`;
          }).join('')}
        </div>

        <div class="filter-controls">
          <select class="form-control" id="filter-goal-category" aria-label="Filter kategori">
            <option value="all">Semua Kategori</option>
            ${CATEGORIES.map(function (c) {
              return `<option value="${e(c)}" ${filterCategory === c ? 'selected' : ''}>${e(c)}</option>`;
            }).join('')}
          </select>
          <select class="form-control" id="filter-goal-status" aria-label="Filter status">
            <option value="all" ${filterStatus === 'all' ? 'selected' : ''}>Semua Status</option>
            <option value="in_progress" ${filterStatus === 'in_progress' ? 'selected' : ''}>Berjalan</option>
            <option value="completed" ${filterStatus === 'completed' ? 'selected' : ''}>Tercapai</option>
            <option value="not_started" ${filterStatus === 'not_started' ? 'selected' : ''}>Belum Mulai</option>
          </select>
        </div>
      </div>

      ${
        filtered.length > 0
          ? `<div class="goal-grid">
              ${filtered.map(renderGoalCard).join('')}
            </div>`
          : `<div class="card">
              ${Finmate.UI.renderEmptyState({
                icon: 'target',
                title: goals.length === 0 ? 'Belum ada Family Goal' : 'Tidak ada goal sesuai filter',
                description: goals.length === 0
                  ? 'Tambahkan target jangka pendek (1 tahun), menengah (3 tahun), atau panjang (5 tahun) bersama pasangan.'
                  : 'Coba ubah filter periode, kategori, atau status untuk melihat goal lainnya.',
                actionHtml: goals.length === 0
                  ? '<button type="button" class="btn btn-primary" id="btn-add-goal-empty">Buat Goal Pertama</button>'
                  : '<button type="button" class="btn btn-secondary" id="btn-reset-goal-filter">Reset Filter</button>'
              })}
            </div>`
      }
    `;
  }

  function renderGoalCard(goal) {
    const m = Calc.calcGoalMetrics(goal);
    const stKey = resolveStatus(goal, m.progress);
    const st = STATUS_MAP[stKey] || STATUS_MAP.in_progress;
    const steps = Array.isArray(goal.actionSteps) ? goal.actionSteps.filter(Boolean) : [];

    return `
      <article class="goal-card">
        <div style="display:flex; justify-content: space-between; align-items: flex-start; gap: 10px;">
          <div>
            <div style="display:flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px;">
              <span class="badge">${e(periodLabel(goal.period))}</span>
              <span class="badge badge-olive">${e(goal.category || 'Umum')}</span>
              <span class="badge ${st.cls}">${e(st.label)}</span>
            </div>
            <h3 style="font-size: var(--text-lg);">${e(goal.title)}</h3>
          </div>
          <span class="badge ${goal.priority === 'Tinggi' ? 'badge-danger' : 'badge'}">${e(goal.priority || 'Sedang')}</span>
        </div>

        ${goal.description ? `<p class="text-sm text-muted">${e(goal.description)}</p>` : ''}

        <div>
          <div style="display:flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px;">
            <span class="text-xs fw-600 text-muted">Progress Pencapaian</span>
            <span class="text-sm fw-700 text-brown">${m.progress}%</span>
          </div>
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
            <div class="metric-cell-label">Deadline</div>
            <div class="metric-cell-value">${e(goal.deadline ? Finmate.Helpers.formatDateID(goal.deadline) : '—')}</div>
          </div>
        </div>

        <div class="text-xs text-muted" style="display:flex; justify-content: space-between; flex-wrap: wrap; gap: 6px;">
          <span>Penanggung jawab: <strong class="text-brown">${e(goal.responsible || 'Suami & Istri')}</strong></span>
          ${m.remainingMonths > 0 ? `<span>Sisa waktu: ${m.remainingMonths} bulan</span>` : ''}
        </div>

        ${
          steps.length > 0
            ? `<div class="action-steps-box">
                 <div class="metric-cell-label" style="margin-bottom: 4px;">Action Steps</div>
                 ${steps.map(function (s) {
                   return `<div class="action-step-item"><span>•</span><span>${e(s)}</span></div>`;
                 }).join('')}
               </div>`
            : ''
        }

        <div style="display:flex; gap: 8px; flex-wrap: wrap; margin-top: auto; padding-top: 6px; border-top: 1px solid var(--color-border);">
          <button type="button" class="btn btn-olive btn-sm" data-topup-goal="${e(goal.id)}">
            + Update Dana
          </button>
          <button type="button" class="btn btn-secondary btn-sm" data-edit-goal="${e(goal.id)}">
            ${Finmate.UI.icon('edit', 14)} Edit
          </button>
          <button type="button" class="btn btn-danger btn-sm" style="margin-left:auto;" data-delete-goal="${e(goal.id)}">
            ${Finmate.UI.icon('trash', 14)} Hapus
          </button>
        </div>
      </article>
    `;
  }

  function openGoalModal(existing) {
    const isEdit = Boolean(existing);
    const g = existing || {
      period: filterPeriod !== 'all' ? filterPeriod : '1_year',
      title: '',
      category: CATEGORIES[0],
      description: '',
      targetAmount: 0,
      currentAmount: 0,
      deadline: '',
      priority: 'Tinggi',
      responsible: 'Suami & Istri',
      actionSteps: [],
      status: 'in_progress'
    };

    const stepsText = Array.isArray(g.actionSteps) ? g.actionSteps.join('\n') : '';

    Finmate.UI.openModal({
      title: isEdit ? 'Edit Family Goal' : 'Tambah Family Goal Baru',
      bodyHtml: `
        <form id="goal-form" class="list-stack" novalidate>
          <div class="form-group">
            <label class="form-label" for="g-title">Nama Target (Goal)</label>
            <input class="form-control" id="g-title" name="title" type="text" value="${e(g.title)}" placeholder="Contoh: Dana Darurat 6 Bulan" required />
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="g-period">Periode</label>
              <select class="form-control" id="g-period" name="period">
                <option value="1_year" ${g.period === '1_year' ? 'selected' : ''}>1 Tahun</option>
                <option value="3_years" ${g.period === '3_years' ? 'selected' : ''}>3 Tahun</option>
                <option value="5_years" ${g.period === '5_years' ? 'selected' : ''}>5 Tahun</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="g-category">Kategori</label>
              <select class="form-control" id="g-category" name="category">
                ${CATEGORIES.map(function (c) {
                  return `<option value="${e(c)}" ${g.category === c ? 'selected' : ''}>${e(c)}</option>`;
                }).join('')}
              </select>
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="g-target">Target Nominal (Rp)</label>
              <input class="form-control" id="g-target" name="targetAmount" type="number" min="0" step="100000" value="${Calc.parseIDR(g.targetAmount)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="g-current">Dana Terkumpul (Rp)</label>
              <input class="form-control" id="g-current" name="currentAmount" type="number" min="0" step="100000" value="${Calc.parseIDR(g.currentAmount)}" />
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="g-deadline">Deadline</label>
              <input class="form-control" id="g-deadline" name="deadline" type="date" value="${e(g.deadline || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="g-priority">Prioritas</label>
              <select class="form-control" id="g-priority" name="priority">
                ${['Tinggi', 'Sedang', 'Rendah'].map(function (p) {
                  return `<option value="${e(p)}" ${g.priority === p ? 'selected' : ''}>${e(p)}</option>`;
                }).join('')}
              </select>
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="g-resp">Penanggung Jawab</label>
              <select class="form-control" id="g-resp" name="responsible">
                ${['Suami & Istri', 'Suami', 'Istri'].map(function (r) {
                  return `<option value="${e(r)}" ${g.responsible === r ? 'selected' : ''}>${e(r)}</option>`;
                }).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="g-status">Status</label>
              <select class="form-control" id="g-status" name="status">
                <option value="not_started" ${g.status === 'not_started' ? 'selected' : ''}>Belum Mulai</option>
                <option value="in_progress" ${g.status === 'in_progress' ? 'selected' : ''}>Berjalan</option>
                <option value="completed" ${g.status === 'completed' ? 'selected' : ''}>Tercapai</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="g-desc">Deskripsi</label>
            <textarea class="form-control" id="g-desc" name="description" style="min-height: 70px;" placeholder="Catatan singkat tentang tujuan ini...">${e(g.description || '')}</textarea>
          </div>

          <div class="form-group">
            <label class="form-label" for="g-steps">Action Steps (1 baris = 1 langkah)</label>
            <textarea class="form-control" id="g-steps" name="actionSteps" style="min-height: 80px;" placeholder="Sisihkan Rp 2.000.000 tiap gajian&#10;Buat rekening khusus target">${e(stepsText)}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="goal-form" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Simpan Goal'}</button>
      `,
      onMount: function (modalRoot, close) {
        const form = modalRoot.querySelector('#goal-form');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const fd = new FormData(form);
          const title = String(fd.get('title') || '').trim();
          const targetAmount = Calc.parseIDR(fd.get('targetAmount'));
          const currentAmount = Calc.parseIDR(fd.get('currentAmount'));

          if (!title) {
            Finmate.Helpers.showToast('Nama target wajib diisi.', 'danger');
            return;
          }
          if (targetAmount <= 0) {
            Finmate.Helpers.showToast('Target nominal harus lebih dari Rp 0.', 'danger');
            return;
          }

          const rawSteps = String(fd.get('actionSteps') || '');
          const actionSteps = rawSteps
            .split('\n')
            .map(function (line) { return line.trim(); })
            .filter(Boolean);

          const progress = Calc.calcProgress(currentAmount, targetAmount);
          let status = String(fd.get('status') || 'in_progress');
          if (progress >= 100) status = 'completed';

          const payload = {
            id: isEdit ? g.id : Finmate.Helpers.generateId('goal'),
            period: String(fd.get('period') || '1_year'),
            title,
            category: String(fd.get('category') || CATEGORIES[0]),
            description: String(fd.get('description') || '').trim(),
            targetAmount,
            currentAmount,
            deadline: String(fd.get('deadline') || ''),
            priority: String(fd.get('priority') || 'Sedang'),
            responsible: String(fd.get('responsible') || 'Suami & Istri'),
            actionSteps,
            status
          };

          Finmate.Store.updateWorkspace(function (ws) {
            ws.goals = ws.goals || [];
            if (isEdit) {
              ws.goals = ws.goals.map(function (item) { return item.id === g.id ? payload : item; });
            } else {
              ws.goals.unshift(payload);
            }
          }, isEdit ? `Memperbarui Family Goal: ${title}.` : `Menambahkan Family Goal: ${title}.`);

          close();
          Finmate.Helpers.showToast(isEdit ? 'Goal berhasil diperbarui.' : 'Goal baru berhasil ditambahkan.', 'success');
        });
      }
    });
  }

  function openTopupModal(goal) {
    Finmate.UI.openModal({
      title: 'Update Dana Terkumpul',
      bodyHtml: `
        <form id="goal-topup-form" class="list-stack" novalidate>
          <p class="text-sm text-muted">Goal: <strong>${e(goal.title)}</strong></p>
          <p class="text-xs text-muted">Dana saat ini: <strong>${e(Calc.formatIDR(goal.currentAmount))}</strong> dari ${e(Calc.formatIDR(goal.targetAmount))}</p>
          <div class="form-group">
            <label class="form-label" for="topup-add">Tambahan Dana (Rp)</label>
            <input class="form-control" id="topup-add" name="addAmount" type="number" min="1" step="50000" placeholder="Contoh: 1000000" required />
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="goal-topup-form" class="btn btn-olive">Tambahkan Dana</button>
      `,
      onMount: function (modalRoot, close) {
        const form = modalRoot.querySelector('#goal-topup-form');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const fd = new FormData(form);
          const add = Calc.parseIDR(fd.get('addAmount'));
          if (add <= 0) {
            Finmate.Helpers.showToast('Masukkan nominal tambahan lebih dari Rp 0.', 'danger');
            return;
          }
          Finmate.Store.updateWorkspace(function (ws) {
            ws.goals = (ws.goals || []).map(function (item) {
              if (item.id !== goal.id) return item;
              const nextCurrent = Calc.parseIDR(item.currentAmount) + add;
              const pct = Calc.calcProgress(nextCurrent, item.targetAmount);
              return Object.assign({}, item, {
                currentAmount: nextCurrent,
                status: pct >= 100 ? 'completed' : 'in_progress'
              });
            });
          }, `Menambahkan ${Calc.formatIDR(add)} ke goal ${goal.title}.`);

          close();
          Finmate.Helpers.showToast('Dana terkumpul berhasil diperbarui.', 'success');
        });
      }
    });
  }

  function confirmDelete(goal) {
    Finmate.UI.openModal({
      title: 'Hapus Family Goal',
      bodyHtml: `<p class="text-sm">Yakin ingin menghapus goal <strong>${e(goal.title)}</strong>?</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="button" class="btn btn-danger" id="btn-confirm-del-goal">Ya, Hapus</button>
      `,
      onMount: function (modalRoot, close) {
        modalRoot.querySelector('#btn-confirm-del-goal').addEventListener('click', function () {
          Finmate.Store.updateWorkspace(function (ws) {
            ws.goals = (ws.goals || []).filter(function (g) { return g.id !== goal.id; });
          }, `Menghapus Family Goal: ${goal.title}.`);
          close();
          Finmate.Helpers.showToast('Family Goal dihapus.');
        });
      }
    });
  }

  function bindEvents(rootEl, rerender) {
    const addBtn = rootEl.querySelector('#btn-add-goal');
    if (addBtn) addBtn.addEventListener('click', function () { openGoalModal(null); });

    const emptyAddBtn = rootEl.querySelector('#btn-add-goal-empty');
    if (emptyAddBtn) emptyAddBtn.addEventListener('click', function () { openGoalModal(null); });

    const resetBtn = rootEl.querySelector('#btn-reset-goal-filter');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        filterPeriod = 'all';
        filterCategory = 'all';
        filterStatus = 'all';
        rerender();
      });
    }

    rootEl.querySelectorAll('[data-goal-period]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filterPeriod = btn.getAttribute('data-goal-period');
        rerender();
      });
    });

    const catSel = rootEl.querySelector('#filter-goal-category');
    if (catSel) {
      catSel.addEventListener('change', function () {
        filterCategory = catSel.value;
        rerender();
      });
    }

    const statusSel = rootEl.querySelector('#filter-goal-status');
    if (statusSel) {
      statusSel.addEventListener('change', function () {
        filterStatus = statusSel.value;
        rerender();
      });
    }

    rootEl.querySelectorAll('[data-topup-goal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-topup-goal');
        const found = (Finmate.Store.state.workspace.goals || []).find(function (g) { return g.id === id; });
        if (found) openTopupModal(found);
      });
    });

    rootEl.querySelectorAll('[data-edit-goal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-edit-goal');
        const found = (Finmate.Store.state.workspace.goals || []).find(function (g) { return g.id === id; });
        if (found) openGoalModal(found);
      });
    });

    rootEl.querySelectorAll('[data-delete-goal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-delete-goal');
        const found = (Finmate.Store.state.workspace.goals || []).find(function (g) { return g.id === id; });
        if (found) confirmDelete(found);
      });
    });
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.FamilyGoals = {
    PERIODS,
    CATEGORIES,
    render,
    bindEvents
  };
})(window);
