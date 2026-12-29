/* ==========================================================================
   FINMATE – Children Education Fund View (Phase 3)
   Multi-child support, TK–Perguruan Tinggi, optional education inflation
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;
  const Calc = Finmate.Calc;

  const LEVELS = ['TK', 'SD', 'SMP', 'SMA', 'Perguruan Tinggi'];

  let filterChild = 'all';
  let filterLevel = 'all';

  function inferPeriod(targetDate) {
    const months = Calc.calcRemainingMonths(targetDate);
    if (months <= 12) return '1_year';
    if (months <= 36) return '3_years';
    return '5_years';
  }

  function syncLinkedGoal(ws, edu) {
    if (!edu.linkedGoalId) return;
    const m = Calc.calcEducationMetrics(edu);
    ws.goals = (ws.goals || []).map(function (g) {
      if (g.id !== edu.linkedGoalId) return g;
      return Object.assign({}, g, {
        title: `Dana Pendidikan ${edu.level} – ${edu.childName}`,
        targetAmount: m.adjustedCost,
        currentAmount: m.currentSavings,
        deadline: edu.targetDate || (edu.entryYear ? `${edu.entryYear}-07-01` : g.deadline),
        status: m.progress >= 100 ? 'completed' : 'in_progress'
      });
    });
  }

  function render(state) {
    const list = Array.isArray(state.workspace.educationFund) ? state.workspace.educationFund : [];
    const childNames = Array.from(new Set(list.map(function (i) { return i.childName; }).filter(Boolean)));

    const filtered = list.filter(function (item) {
      if (filterChild !== 'all' && item.childName !== filterChild) return false;
      if (filterLevel !== 'all' && item.level !== filterLevel) return false;
      return true;
    });

    let totalTarget = 0;
    let totalSavings = 0;
    let totalMonthly = 0;

    list.forEach(function (item) {
      const m = Calc.calcEducationMetrics(item);
      totalTarget += m.adjustedCost;
      totalSavings += m.currentSavings;
      totalMonthly += m.monthlySavings;
    });

    const overallProgress = Calc.calcProgress(totalSavings, totalTarget);

    return `
      <section class="module-visual-banner banner-education">
        <div>
          <div class="module-visual-eyebrow">Masa Depan Buah Hati</div>
          <h1 class="module-visual-title">Children Education Fund</h1>
          <p class="module-visual-sub">Rencanakan biaya pendidikan setiap anak dari TK hingga Perguruan Tinggi dengan proyeksi inflasi opsional.</p>
        </div>
        <button type="button" class="btn btn-secondary" id="btn-add-edu" style="background: rgba(255,255,255,0.94);">
          ${Finmate.UI.icon('plus', 15)} Tambah Dana Pendidikan
        </button>
      </section>

      <section class="kpi-grid" style="margin-bottom: var(--space-6);">
        ${Finmate.UI.renderKpiCard({
          label: 'Total Rencana Pendidikan',
          value: String(list.length),
          meta: `${childNames.length} anak terdaftar`,
          icon: 'book'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Total Target Biaya',
          value: Calc.formatIDR(totalTarget),
          meta: 'Termasuk inflasi jika diaktifkan',
          icon: 'wallet'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Dana Terkumpul',
          value: Calc.formatIDR(totalSavings),
          meta: `Progress ${overallProgress}% · Sisa ${Calc.formatIDR(Calc.calcRemaining(totalTarget, totalSavings))}`,
          progress: overallProgress,
          icon: 'sparkles'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Tabungan Pendidikan / Bln',
          value: Calc.formatIDR(totalMonthly),
          meta: 'Total seluruh jenjang aktif',
          icon: 'calendar'
        })}
      </section>

      <div class="filter-bar">
        <div class="tab-pills">
          <button type="button" class="tab-pill ${filterLevel === 'all' ? 'is-active' : ''}" data-edu-level="all">
            Semua Jenjang
          </button>
          ${LEVELS.map(function (lvl) {
            const active = filterLevel === lvl ? 'is-active' : '';
            return `<button type="button" class="tab-pill ${active}" data-edu-level="${e(lvl)}">${e(lvl)}</button>`;
          }).join('')}
        </div>

        ${
          childNames.length > 0
            ? `<div class="filter-controls">
                 <select class="form-control" id="filter-edu-child" aria-label="Filter anak">
                   <option value="all">Semua Anak</option>
                   ${childNames.map(function (cn) {
                     return `<option value="${e(cn)}" ${filterChild === cn ? 'selected' : ''}>${e(cn)}</option>`;
                   }).join('')}
                 </select>
               </div>`
            : ''
        }
      </div>

      ${
        filtered.length > 0
          ? `<div class="goal-grid">
              ${filtered.map(function (item) { return renderEduCard(item, state.workspace); }).join('')}
            </div>`
          : `<div class="card">
              ${Finmate.UI.renderEmptyState({
                icon: 'book',
                title: list.length === 0 ? 'Belum ada rencana dana pendidikan' : 'Tidak ada rencana sesuai filter',
                description: 'Tambahkan target biaya masuk TK, SD, SMP, SMA, atau Perguruan Tinggi untuk buah hati Anda.',
                actionHtml: '<button type="button" class="btn btn-primary" id="btn-add-edu-empty">Tambah Rencana Pendidikan</button>'
              })}
            </div>`
      }
    `;
  }

  function renderEduCard(item, ws) {
    const m = Calc.calcEducationMetrics(item);
    const isLinked = Boolean(item.linkedGoalId && (ws.goals || []).some(function (g) { return g.id === item.linkedGoalId; }));
    const yearsLabel = m.remainingMonths >= 12
      ? `${Math.floor(m.remainingMonths / 12)} th ${m.remainingMonths % 12} bln`
      : `${m.remainingMonths} bulan`;

    return `
      <article class="goal-card">
        <div style="display:flex; justify-content: space-between; align-items: flex-start; gap: 10px;">
          <div>
            <div style="display:flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px;">
              <span class="badge badge-olive">${e(item.level)}</span>
              ${item.entryYear ? `<span class="badge">Masuk ${e(item.entryYear)}</span>` : ''}
              ${isLinked ? '<span class="badge badge-success">Terhubung ke Goals</span>' : ''}
            </div>
            <h3 style="font-size: var(--text-lg);">${e(item.childName)}</h3>
            <div class="text-xs text-muted">
              ${item.birthYear ? 'Lahir tahun ' + e(item.birthYear) : 'Tahun lahir belum diisi'}
              ${m.inflationRate > 0 ? ` · Inflasi ${m.inflationRate}%/th` : ' · Tanpa proyeksi inflasi'}
            </div>
          </div>
          <span class="badge ${m.progress >= 100 ? 'badge-success' : 'badge'}">${m.progress}%</span>
        </div>

        <div>
          <div style="display:flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px;">
            <span class="text-xs fw-600 text-muted">Progress Dana Pendidikan</span>
            <span class="text-xs fw-700 text-brown">${e(Calc.formatIDR(m.currentSavings))} / ${e(Calc.formatIDR(m.adjustedCost))}</span>
          </div>
          ${Finmate.UI.renderProgressBar(m.progress, true)}
          ${
            m.inflationRate > 0
              ? `<div class="text-xs text-muted" style="margin-top: 4px;">
                   Biaya saat ini: ${e(Calc.formatIDR(m.baseCost))} → Proyeksi (${m.inflationRate}%/th): <strong>${e(Calc.formatIDR(m.adjustedCost))}</strong>
                 </div>`
              : ''
          }
        </div>

        <div class="goal-metrics-grid">
          <div>
            <div class="metric-cell-label">Kekurangan Dana</div>
            <div class="metric-cell-value">${e(Calc.formatIDR(m.remaining))}</div>
          </div>
          <div>
            <div class="metric-cell-label">Sisa Waktu</div>
            <div class="metric-cell-value">${e(yearsLabel)}</div>
          </div>
          <div>
            <div class="metric-cell-label">Tabungan / Bln</div>
            <div class="metric-cell-value">${e(Calc.formatIDR(m.monthlySavings))}</div>
          </div>
        </div>

        <div style="display:flex; gap: 8px; flex-wrap: wrap; margin-top: auto; padding-top: 6px; border-top: 1px solid var(--color-border);">
          <button type="button" class="btn btn-olive btn-sm" data-topup-edu="${e(item.id)}">+ Tambah Dana</button>
          ${
            !isLinked
              ? `<button type="button" class="btn btn-secondary btn-sm" data-link-edu="${e(item.id)}">Hubungkan ke Goals</button>`
              : ''
          }
          <button type="button" class="btn btn-secondary btn-sm" data-edit-edu="${e(item.id)}">
            ${Finmate.UI.icon('edit', 14)} Edit
          </button>
          <button type="button" class="btn btn-danger btn-sm" style="margin-left:auto;" data-delete-edu="${e(item.id)}">
            ${Finmate.UI.icon('trash', 14)} Hapus
          </button>
        </div>
      </article>
    `;
  }

  function openEduModal(existing) {
    const isEdit = Boolean(existing);
    const familyChildren = (Finmate.Store.state.workspace.familyIdentity && Finmate.Store.state.workspace.familyIdentity.children) || [];

    const item = existing || {
      childName: familyChildren[0] ? familyChildren[0].name : '',
      birthYear: familyChildren[0] && familyChildren[0].birthDate ? familyChildren[0].birthDate.slice(0, 4) : '',
      level: filterLevel !== 'all' ? filterLevel : 'SD',
      entryYear: new Date().getFullYear() + 3,
      targetDate: `${new Date().getFullYear() + 3}-07-01`,
      estimatedCost: 0,
      currentSavings: 0,
      inflationRate: 0
    };

    Finmate.UI.openModal({
      title: isEdit ? 'Edit Dana Pendidikan Anak' : 'Tambah Dana Pendidikan Anak',
      bodyHtml: `
        <form id="edu-form" class="list-stack" novalidate>
          ${
            familyChildren.length > 0 && !isEdit
              ? `<div class="form-group">
                   <label class="form-label" for="edu-pick-child">Pilih Cepat dari Profil Anak (Opsional)</label>
                   <select class="form-control" id="edu-pick-child">
                     <option value="">— Ketik manual di bawah —</option>
                     ${familyChildren.map(function (c, i) {
                       return `<option value="${i}">${e(c.name)}</option>`;
                     }).join('')}
                   </select>
                 </div>`
              : ''
          }

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="edu-name">Nama Anak</label>
              <input class="form-control" id="edu-name" name="childName" type="text" value="${e(item.childName)}" placeholder="Nama anak" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="edu-birth">Tahun Lahir</label>
              <input class="form-control" id="edu-birth" name="birthYear" type="number" min="1995" max="2040" value="${e(item.birthYear || '')}" placeholder="2022" />
            </div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label" for="edu-level">Jenjang</label>
              <select class="form-control" id="edu-level" name="level">
                ${LEVELS.map(function (lvl) {
                  return `<option value="${e(lvl)}" ${item.level === lvl ? 'selected' : ''}>${e(lvl)}</option>`;
                }).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="edu-entry">Tahun Masuk</label>
              <input class="form-control" id="edu-entry" name="entryYear" type="number" min="2024" max="2060" value="${e(item.entryYear || '')}" placeholder="2029" />
            </div>
            <div class="form-group">
              <label class="form-label" for="edu-date">Target Waktu</label>
              <input class="form-control" id="edu-date" name="targetDate" type="date" value="${e(item.targetDate || '')}" />
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="edu-cost">Estimasi Biaya (Rp)</label>
              <input class="form-control" id="edu-cost" name="estimatedCost" type="number" min="0" step="500000" value="${Calc.parseIDR(item.estimatedCost)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="edu-savings">Dana Terkumpul (Rp)</label>
              <input class="form-control" id="edu-savings" name="currentSavings" type="number" min="0" step="250000" value="${Calc.parseIDR(item.currentSavings)}" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="edu-inflation">Asumsi Inflasi Pendidikan (%/tahun, opsional)</label>
            <input class="form-control" id="edu-inflation" name="inflationRate" type="number" min="0" max="25" step="0.5" value="${Number(item.inflationRate) || 0}" />
            <span class="form-hint">Isi 0 jika tidak ingin menghitung inflasi. Umumnya berkisar 5%–10%/tahun.</span>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="edu-form" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Simpan Rencana'}</button>
      `,
      onMount: function (modalRoot, close) {
        const picker = modalRoot.querySelector('#edu-pick-child');
        if (picker) {
          picker.addEventListener('change', function () {
            const idx = picker.value;
            if (idx === '') return;
            const c = familyChildren[Number(idx)];
            if (c) {
              modalRoot.querySelector('#edu-name').value = c.name || '';
              if (c.birthDate) modalRoot.querySelector('#edu-birth').value = c.birthDate.slice(0, 4);
            }
          });
        }

        const form = modalRoot.querySelector('#edu-form');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const fd = new FormData(form);
          const childName = String(fd.get('childName') || '').trim();
          const estimatedCost = Calc.parseIDR(fd.get('estimatedCost'));
          const currentSavings = Calc.parseIDR(fd.get('currentSavings'));
          const entryYear = String(fd.get('entryYear') || '').trim();
          const targetDate = String(fd.get('targetDate') || '').trim() || (entryYear ? `${entryYear}-07-01` : '');
          const inflationRate = Math.max(0, Math.min(25, Number(fd.get('inflationRate')) || 0));

          if (!childName) {
            Finmate.Helpers.showToast('Nama anak wajib diisi.', 'danger');
            return;
          }
          if (estimatedCost <= 0) {
            Finmate.Helpers.showToast('Estimasi biaya harus lebih dari Rp 0.', 'danger');
            return;
          }

          const payload = {
            id: isEdit ? item.id : Finmate.Helpers.generateId('edu'),
            childName,
            birthYear: String(fd.get('birthYear') || '').trim(),
            level: String(fd.get('level') || 'SD'),
            entryYear,
            targetDate,
            estimatedCost,
            currentSavings,
            inflationRate,
            linkedGoalId: isEdit ? (item.linkedGoalId || null) : null
          };

          Finmate.Store.updateWorkspace(function (ws) {
            ws.educationFund = ws.educationFund || [];
            if (isEdit) {
              ws.educationFund = ws.educationFund.map(function (x) { return x.id === item.id ? payload : x; });
              syncLinkedGoal(ws, payload);
            } else {
              ws.educationFund.unshift(payload);
            }
          }, isEdit ? `Memperbarui dana pendidikan ${payload.level} (${childName}).` : `Menambahkan dana pendidikan ${payload.level} (${childName}).`);

          close();
          Finmate.Helpers.showToast(isEdit ? 'Dana pendidikan diperbarui.' : 'Dana pendidikan ditambahkan.', 'success');
        });
      }
    });
  }

  function openTopupModal(item) {
    const m = Calc.calcEducationMetrics(item);
    Finmate.UI.openModal({
      title: 'Tambah Dana Pendidikan',
      bodyHtml: `
        <form id="edu-topup-form" class="list-stack" novalidate>
          <p class="text-sm text-muted"><strong>${e(item.childName)}</strong> – Jenjang ${e(item.level)}</p>
          <p class="text-xs text-muted">Terkumpul: <strong>${e(Calc.formatIDR(m.currentSavings))}</strong> / ${e(Calc.formatIDR(m.adjustedCost))}</p>
          <div class="form-group">
            <label class="form-label" for="edu-add-amt">Nominal Tambahan (Rp)</label>
            <input class="form-control" id="edu-add-amt" name="addAmount" type="number" min="1" step="100000" placeholder="Contoh: 1000000" required />
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="edu-topup-form" class="btn btn-olive">Simpan Dana</button>
      `,
      onMount: function (modalRoot, close) {
        const form = modalRoot.querySelector('#edu-topup-form');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const add = Calc.parseIDR(new FormData(form).get('addAmount'));
          if (add <= 0) {
            Finmate.Helpers.showToast('Masukkan nominal lebih dari Rp 0.', 'danger');
            return;
          }
          Finmate.Store.updateWorkspace(function (ws) {
            ws.educationFund = (ws.educationFund || []).map(function (x) {
              if (x.id !== item.id) return x;
              const updated = Object.assign({}, x, { currentSavings: Calc.parseIDR(x.currentSavings) + add });
              syncLinkedGoal(ws, updated);
              return updated;
            });
          }, `Menambahkan ${Calc.formatIDR(add)} ke dana pendidikan ${item.level} ${item.childName}.`);
          close();
          Finmate.Helpers.showToast('Dana pendidikan diperbarui.', 'success');
        });
      }
    });
  }

  function linkToFamilyGoals(item) {
    const m = Calc.calcEducationMetrics(item);
    Finmate.Store.updateWorkspace(function (ws) {
      ws.goals = ws.goals || [];
      if (item.linkedGoalId && ws.goals.some(function (g) { return g.id === item.linkedGoalId; })) return;
      const goalId = Finmate.Helpers.generateId('goal');
      ws.goals.unshift({
        id: goalId,
        period: inferPeriod(item.targetDate),
        title: `Dana Pendidikan ${item.level} – ${item.childName}`,
        category: 'Pendidikan',
        description: `Terhubung otomatis dari Children Education Fund (Target masuk ${item.entryYear || '—'}).`,
        targetAmount: m.adjustedCost,
        currentAmount: m.currentSavings,
        deadline: item.targetDate || '',
        priority: 'Tinggi',
        responsible: 'Suami & Istri',
        actionSteps: [`Tabung rutin ${Calc.formatIDR(m.monthlySavings)}/bulan`],
        status: m.progress >= 100 ? 'completed' : 'in_progress',
        sourceRef: { module: 'educationFund', id: item.id }
      });
      ws.educationFund = (ws.educationFund || []).map(function (x) {
        return x.id === item.id ? Object.assign({}, x, { linkedGoalId: goalId }) : x;
      });
    }, `Menghubungkan dana pendidikan ${item.level} ${item.childName} ke Family Goals.`);
    Finmate.Helpers.showToast('Berhasil dihubungkan ke Family Goals.', 'success');
  }

  function confirmDelete(item) {
    Finmate.UI.openModal({
      title: 'Hapus Rencana Pendidikan',
      bodyHtml: `<p class="text-sm">Yakin ingin menghapus rencana pendidikan <strong>${e(item.level)} – ${e(item.childName)}</strong>?</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="button" class="btn btn-danger" id="btn-confirm-del-edu">Ya, Hapus</button>
      `,
      onMount: function (modalRoot, close) {
        modalRoot.querySelector('#btn-confirm-del-edu').addEventListener('click', function () {
          Finmate.Store.updateWorkspace(function (ws) {
            ws.educationFund = (ws.educationFund || []).filter(function (x) { return x.id !== item.id; });
          }, `Menghapus dana pendidikan ${item.level} (${item.childName}).`);
          close();
          Finmate.Helpers.showToast('Rencana pendidikan dihapus.');
        });
      }
    });
  }

  function bindEvents(rootEl, rerender) {
    const addBtn = rootEl.querySelector('#btn-add-edu');
    if (addBtn) addBtn.addEventListener('click', function () { openEduModal(null); });

    const addEmpty = rootEl.querySelector('#btn-add-edu-empty');
    if (addEmpty) addEmpty.addEventListener('click', function () { openEduModal(null); });

    rootEl.querySelectorAll('[data-edu-level]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filterLevel = btn.getAttribute('data-edu-level');
        rerender();
      });
    });

    const childSel = rootEl.querySelector('#filter-edu-child');
    if (childSel) {
      childSel.addEventListener('change', function () {
        filterChild = childSel.value;
        rerender();
      });
    }

    rootEl.querySelectorAll('[data-topup-edu]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-topup-edu');
        const found = (Finmate.Store.state.workspace.educationFund || []).find(function (x) { return x.id === id; });
        if (found) openTopupModal(found);
      });
    });

    rootEl.querySelectorAll('[data-link-edu]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-link-edu');
        const found = (Finmate.Store.state.workspace.educationFund || []).find(function (x) { return x.id === id; });
        if (found) linkToFamilyGoals(found);
      });
    });

    rootEl.querySelectorAll('[data-edit-edu]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-edit-edu');
        const found = (Finmate.Store.state.workspace.educationFund || []).find(function (x) { return x.id === id; });
        if (found) openEduModal(found);
      });
    });

    rootEl.querySelectorAll('[data-delete-edu]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-delete-edu');
        const found = (Finmate.Store.state.workspace.educationFund || []).find(function (x) { return x.id === id; });
        if (found) confirmDelete(found);
      });
    });
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.EducationFund = {
    LEVELS,
    render,
    bindEvents
  };
})(window);
