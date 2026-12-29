/* ==========================================================================
   FINMATE – House & Vehicle Planner View (Phase 3)
   Separates Asset Price, DP, Additional Costs, Loan Principal & Installments
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;
  const Calc = Finmate.Calc;

  let activeTab = 'all'; // all | house | vehicle

  function inferPeriod(targetDate) {
    const months = Calc.calcRemainingMonths(targetDate);
    if (months <= 12) return '1_year';
    if (months <= 36) return '3_years';
    return '5_years';
  }

  function syncLinkedGoal(ws, asset) {
    if (!asset.linkedGoalId) return;
    const m = Calc.calcAssetMetrics(asset);
    ws.goals = (ws.goals || []).map(function (g) {
      if (g.id !== asset.linkedGoalId) return g;
      return Object.assign({}, g, {
        title: (asset.type === 'vehicle' ? 'DP Kendaraan: ' : 'DP & Biaya Rumah: ') + asset.name,
        targetAmount: m.upfrontNeeded,
        currentAmount: m.currentSavings,
        deadline: asset.targetDate || g.deadline,
        status: m.progress >= 100 ? 'completed' : 'in_progress'
      });
    });
  }

  function render(state) {
    const assets = Array.isArray(state.workspace.assets) ? state.workspace.assets : [];
    const filtered = activeTab === 'all'
      ? assets
      : assets.filter(function (a) { return a.type === activeTab; });

    let totalAssetPrice = 0;
    let totalUpfront = 0;
    let totalSavings = 0;
    let totalMonthly = 0;

    assets.forEach(function (a) {
      const m = Calc.calcAssetMetrics(a);
      totalAssetPrice += m.assetPrice;
      totalUpfront += m.upfrontNeeded;
      totalSavings += m.currentSavings;
      totalMonthly += m.monthlySavings;
    });

    const overallProgress = Calc.calcProgress(totalSavings, totalUpfront);
    const houseCount = assets.filter(function (a) { return a.type === 'house'; }).length;
    const vehicleCount = assets.filter(function (a) { return a.type === 'vehicle'; }).length;

    return `
      <section class="module-visual-banner banner-house">
        <div>
          <div class="module-visual-eyebrow">Aset &amp; Hunian Keluarga</div>
          <h1 class="module-visual-title">House &amp; Vehicle Planner</h1>
          <p class="module-visual-sub">Pisahkan harga aset, target DP, biaya tambahan, dan estimasi cicilan agar arus kas tetap tenang.</p>
        </div>
        <div style="display:flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" class="btn btn-secondary" id="btn-add-house" style="background: rgba(255,255,255,0.94);">
            ${Finmate.UI.icon('plus', 15)} Tambah Rumah
          </button>
          <button type="button" class="btn btn-primary" id="btn-add-vehicle" style="border: 1px solid rgba(235,211,165,0.4);">
            ${Finmate.UI.icon('plus', 15)} Tambah Kendaraan
          </button>
        </div>
      </section>

      <section class="kpi-grid" style="margin-bottom: var(--space-6);">
        ${Finmate.UI.renderKpiCard({
          label: 'Total Harga Aset',
          value: Calc.formatIDR(totalAssetPrice),
          meta: `${houseCount} rumah · ${vehicleCount} kendaraan`,
          icon: 'building'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Total Kebutuhan Awal (DP + Biaya)',
          value: Calc.formatIDR(totalUpfront),
          meta: 'Terpisah dari pokok cicilan',
          icon: 'wallet'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Dana Awal Terkumpul',
          value: Calc.formatIDR(totalSavings),
          meta: `Progress ${overallProgress}% · Sisa ${Calc.formatIDR(Calc.calcRemaining(totalUpfront, totalSavings))}`,
          progress: overallProgress,
          icon: 'sparkles'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Tabungan DP / Bulan',
          value: Calc.formatIDR(totalMonthly),
          meta: 'Berdasarkan target waktu pembelian',
          icon: 'calendar'
        })}
      </section>

      <div class="filter-bar">
        <div class="tab-pills">
          <button type="button" class="tab-pill ${activeTab === 'all' ? 'is-active' : ''}" data-asset-tab="all">
            Semua (${assets.length})
          </button>
          <button type="button" class="tab-pill ${activeTab === 'house' ? 'is-active' : ''}" data-asset-tab="house">
            Rumah (${houseCount})
          </button>
          <button type="button" class="tab-pill ${activeTab === 'vehicle' ? 'is-active' : ''}" data-asset-tab="vehicle">
            Kendaraan (${vehicleCount})
          </button>
        </div>
      </div>

      ${
        filtered.length > 0
          ? `<div class="goal-grid">
              ${filtered.map(function (a) { return renderAssetCard(a, state.workspace); }).join('')}
            </div>`
          : `<div class="card">
              ${Finmate.UI.renderEmptyState({
                icon: 'building',
                title: 'Belum ada rencana rumah atau kendaraan',
                description: 'Tambahkan target rumah atau kendaraan keluarga untuk menghitung kebutuhan DP, biaya tambahan, tabungan bulanan, dan estimasi cicilan.',
                actionHtml: '<button type="button" class="btn btn-primary" id="btn-add-asset-empty">Tambah Rencana Aset</button>'
              })}
            </div>`
      }
    `;
  }

  function renderAssetCard(asset, ws) {
    const m = Calc.calcAssetMetrics(asset);
    const isHouse = asset.type !== 'vehicle';
    const isLinked = Boolean(asset.linkedGoalId && (ws.goals || []).some(function (g) { return g.id === asset.linkedGoalId; }));

    return `
      <article class="goal-card">
        <div style="display:flex; justify-content: space-between; align-items: flex-start; gap: 10px;">
          <div>
            <div style="display:flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px;">
              <span class="badge badge-olive">${isHouse ? 'Rumah' : 'Kendaraan'}</span>
              ${isLinked ? '<span class="badge badge-success">Terhubung ke Goals</span>' : ''}
            </div>
            <h3 style="font-size: var(--text-lg);">${e(asset.name)}</h3>
          </div>
          <span class="badge ${m.progress >= 100 ? 'badge-success' : 'badge'}">${m.progress}%</span>
        </div>

        <!-- Separated Asset Price, DP, Additional Cost -->
        <div class="goal-metrics-grid">
          <div>
            <div class="metric-cell-label">Harga Target Aset</div>
            <div class="metric-cell-value">${e(Calc.formatIDR(m.assetPrice))}</div>
          </div>
          <div>
            <div class="metric-cell-label">Target DP</div>
            <div class="metric-cell-value">${e(Calc.formatIDR(m.dpAmount))}</div>
          </div>
          <div>
            <div class="metric-cell-label">${isHouse ? 'Biaya Tambahan' : 'Pokok Kredit'}</div>
            <div class="metric-cell-value">${e(Calc.formatIDR(isHouse ? m.additionalCost : m.loanPrincipal))}</div>
          </div>
        </div>

        <!-- Upfront Progress -->
        <div>
          <div style="display:flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px;">
            <span class="text-xs fw-600 text-muted">
              Progress Dana Awal (${isHouse ? 'DP + Biaya Tambahan' : 'Target DP'})
            </span>
            <span class="text-xs fw-700 text-brown">${e(Calc.formatIDR(m.currentSavings))} / ${e(Calc.formatIDR(m.upfrontNeeded))}</span>
          </div>
          ${Finmate.UI.renderProgressBar(m.progress, true)}
        </div>

        <!-- Savings & Installment Summary -->
        <div class="goal-metrics-grid">
          <div>
            <div class="metric-cell-label">Kekurangan Dana</div>
            <div class="metric-cell-value">${e(Calc.formatIDR(m.remaining))}</div>
          </div>
          <div>
            <div class="metric-cell-label">Tabungan / Bln</div>
            <div class="metric-cell-value">${e(Calc.formatIDR(m.monthlySavings))}</div>
          </div>
          <div>
            <div class="metric-cell-label">Est. Cicilan (${m.tenorYears || 0} th)</div>
            <div class="metric-cell-value">${e(Calc.formatIDR(m.estimatedInstallment))}/bln</div>
          </div>
        </div>

        <div class="text-xs text-muted" style="display:flex; justify-content: space-between; flex-wrap: wrap; gap: 6px;">
          <span>Target pembelian: <strong class="text-brown">${e(asset.targetDate ? Finmate.Helpers.formatDateID(asset.targetDate) : '—')}</strong></span>
          <span>Pokok pembiayaan: <strong class="text-brown">${e(Calc.formatIDR(m.loanPrincipal))}</strong></span>
        </div>

        <div style="display:flex; gap: 8px; flex-wrap: wrap; margin-top: auto; padding-top: 6px; border-top: 1px solid var(--color-border);">
          <button type="button" class="btn btn-olive btn-sm" data-topup-asset="${e(asset.id)}">+ Tambah Dana</button>
          ${
            !isLinked
              ? `<button type="button" class="btn btn-secondary btn-sm" data-link-asset="${e(asset.id)}">Hubungkan ke Goals</button>`
              : ''
          }
          <button type="button" class="btn btn-secondary btn-sm" data-edit-asset="${e(asset.id)}">
            ${Finmate.UI.icon('edit', 14)} Edit
          </button>
          <button type="button" class="btn btn-danger btn-sm" style="margin-left:auto;" data-delete-asset="${e(asset.id)}">
            ${Finmate.UI.icon('trash', 14)} Hapus
          </button>
        </div>
      </article>
    `;
  }

  function openAssetModal(existing, forcedType) {
    const isEdit = Boolean(existing);
    const type = isEdit ? existing.type : (forcedType || 'house');
    const a = existing || {
      type,
      name: '',
      assetPrice: 0,
      dpAmount: 0,
      additionalCost: 0,
      currentSavings: 0,
      targetDate: '',
      tenorYears: type === 'house' ? 15 : 5,
      interestRate: type === 'house' ? 8 : 6,
      estimatedInstallment: 0
    };

    Finmate.UI.openModal({
      title: isEdit
        ? (a.type === 'vehicle' ? 'Edit Rencana Kendaraan' : 'Edit Rencana Rumah')
        : (type === 'vehicle' ? 'Tambah Rencana Kendaraan' : 'Tambah Rencana Rumah'),
      bodyHtml: `
        <form id="asset-form" class="list-stack" novalidate>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="as-type">Jenis Aset</label>
              <select class="form-control" id="as-type" name="type">
                <option value="house" ${a.type === 'house' ? 'selected' : ''}>Rumah</option>
                <option value="vehicle" ${a.type === 'vehicle' ? 'selected' : ''}>Kendaraan</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="as-name">Nama / Jenis Aset</label>
              <input class="form-control" id="as-name" name="name" type="text" value="${e(a.name)}" placeholder="Contoh: Rumah Tipe 70 / MPV Keluarga" required />
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="as-price">Harga Target Aset (Rp)</label>
              <input class="form-control" id="as-price" name="assetPrice" type="number" min="0" step="1000000" value="${Calc.parseIDR(a.assetPrice)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="as-dp">Target DP (Rp)</label>
              <input class="form-control" id="as-dp" name="dpAmount" type="number" min="0" step="500000" value="${Calc.parseIDR(a.dpAmount)}" required />
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group" id="as-add-cost-wrap" style="${a.type === 'vehicle' ? 'display:none;' : ''}">
              <label class="form-label" for="as-add-cost">Biaya Tambahan (BPHTB/Notaris) (Rp)</label>
              <input class="form-control" id="as-add-cost" name="additionalCost" type="number" min="0" step="500000" value="${Calc.parseIDR(a.additionalCost)}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="as-savings">Dana Terkumpul Saat Ini (Rp)</label>
              <input class="form-control" id="as-savings" name="currentSavings" type="number" min="0" step="500000" value="${Calc.parseIDR(a.currentSavings)}" />
            </div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label" for="as-date">Target Pembelian</label>
              <input class="form-control" id="as-date" name="targetDate" type="date" value="${e(a.targetDate || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="as-tenor">Tenor (Tahun)</label>
              <input class="form-control" id="as-tenor" name="tenorYears" type="number" min="0" max="30" step="1" value="${Number(a.tenorYears) || 0}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="as-rate">Est. Bunga (%/th)</label>
              <input class="form-control" id="as-rate" name="interestRate" type="number" min="0" max="30" step="0.5" value="${Number(a.interestRate) || 0}" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="as-manual-inst">Estimasi Cicilan Manual (Rp/bln, opsional)</label>
            <input class="form-control" id="as-manual-inst" name="estimatedInstallment" type="number" min="0" step="100000" value="${Calc.parseIDR(a.estimatedInstallment)}" placeholder="Biarkan 0 untuk hitung otomatis dari pokok & tenor" />
            <span class="form-hint">Jika diisi 0, cicilan dihitung otomatis dari (Harga Aset − DP), Tenor, dan Estimasi Bunga.</span>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="asset-form" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Simpan Rencana'}</button>
      `,
      onMount: function (modalRoot, close) {
        const typeSelect = modalRoot.querySelector('#as-type');
        const addCostWrap = modalRoot.querySelector('#as-add-cost-wrap');
        if (typeSelect && addCostWrap) {
          typeSelect.addEventListener('change', function () {
            addCostWrap.style.display = typeSelect.value === 'vehicle' ? 'none' : '';
          });
        }

        const form = modalRoot.querySelector('#asset-form');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const fd = new FormData(form);
          const itemType = fd.get('type') === 'vehicle' ? 'vehicle' : 'house';
          const name = String(fd.get('name') || '').trim();
          const assetPrice = Calc.parseIDR(fd.get('assetPrice'));
          const dpAmount = Calc.parseIDR(fd.get('dpAmount'));
          const additionalCost = itemType === 'house' ? Calc.parseIDR(fd.get('additionalCost')) : 0;
          const currentSavings = Calc.parseIDR(fd.get('currentSavings'));
          const tenorYears = Math.max(0, Number(fd.get('tenorYears')) || 0);
          const interestRate = Math.max(0, Number(fd.get('interestRate')) || 0);
          const estimatedInstallment = Calc.parseIDR(fd.get('estimatedInstallment'));

          if (!name) {
            Finmate.Helpers.showToast('Nama rumah/kendaraan wajib diisi.', 'danger');
            return;
          }
          if (assetPrice <= 0) {
            Finmate.Helpers.showToast('Harga target aset harus lebih dari Rp 0.', 'danger');
            return;
          }
          if (dpAmount > assetPrice) {
            Finmate.Helpers.showToast('Target DP tidak boleh melebihi harga aset.', 'danger');
            return;
          }

          const payload = {
            id: isEdit ? a.id : Finmate.Helpers.generateId('ast'),
            type: itemType,
            name,
            assetPrice,
            dpAmount,
            additionalCost,
            currentSavings,
            targetDate: String(fd.get('targetDate') || ''),
            tenorYears,
            interestRate,
            estimatedInstallment,
            linkedGoalId: isEdit ? (a.linkedGoalId || null) : null
          };

          Finmate.Store.updateWorkspace(function (ws) {
            ws.assets = ws.assets || [];
            if (isEdit) {
              ws.assets = ws.assets.map(function (x) { return x.id === a.id ? payload : x; });
              syncLinkedGoal(ws, payload);
            } else {
              ws.assets.unshift(payload);
            }
          }, isEdit ? `Memperbarui rencana aset: ${name}.` : `Menambahkan rencana aset: ${name}.`);

          close();
          Finmate.Helpers.showToast(isEdit ? 'Rencana aset diperbarui.' : 'Rencana aset ditambahkan.', 'success');
        });
      }
    });
  }

  function openTopupModal(asset) {
    const m = Calc.calcAssetMetrics(asset);
    Finmate.UI.openModal({
      title: 'Tambah Dana Aset',
      bodyHtml: `
        <form id="asset-topup-form" class="list-stack" novalidate>
          <p class="text-sm text-muted">Aset: <strong>${e(asset.name)}</strong></p>
          <p class="text-xs text-muted">Dana awal terkumpul: <strong>${e(Calc.formatIDR(m.currentSavings))}</strong> / ${e(Calc.formatIDR(m.upfrontNeeded))}</p>
          <div class="form-group">
            <label class="form-label" for="as-add-amt">Nominal Tambahan (Rp)</label>
            <input class="form-control" id="as-add-amt" name="addAmount" type="number" min="1" step="100000" placeholder="Contoh: 2500000" required />
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="asset-topup-form" class="btn btn-olive">Simpan Dana</button>
      `,
      onMount: function (modalRoot, close) {
        const form = modalRoot.querySelector('#asset-topup-form');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const add = Calc.parseIDR(new FormData(form).get('addAmount'));
          if (add <= 0) {
            Finmate.Helpers.showToast('Masukkan nominal lebih dari Rp 0.', 'danger');
            return;
          }
          Finmate.Store.updateWorkspace(function (ws) {
            ws.assets = (ws.assets || []).map(function (x) {
              if (x.id !== asset.id) return x;
              const updated = Object.assign({}, x, { currentSavings: Calc.parseIDR(x.currentSavings) + add });
              syncLinkedGoal(ws, updated);
              return updated;
            });
          }, `Menambahkan ${Calc.formatIDR(add)} ke dana ${asset.name}.`);
          close();
          Finmate.Helpers.showToast('Dana aset berhasil diperbarui.', 'success');
        });
      }
    });
  }

  function linkToFamilyGoals(asset) {
    const m = Calc.calcAssetMetrics(asset);
    Finmate.Store.updateWorkspace(function (ws) {
      ws.goals = ws.goals || [];
      if (asset.linkedGoalId && ws.goals.some(function (g) { return g.id === asset.linkedGoalId; })) {
        return;
      }
      const goalId = Finmate.Helpers.generateId('goal');
      ws.goals.unshift({
        id: goalId,
        period: inferPeriod(asset.targetDate),
        title: (asset.type === 'vehicle' ? 'DP Kendaraan: ' : 'DP & Biaya Rumah: ') + asset.name,
        category: 'Rumah & Aset',
        description: `Terhubung otomatis dari House & Vehicle Planner (Harga aset ${Calc.formatIDR(m.assetPrice)}).`,
        targetAmount: m.upfrontNeeded,
        currentAmount: m.currentSavings,
        deadline: asset.targetDate || '',
        priority: 'Tinggi',
        responsible: 'Suami & Istri',
        actionSteps: [`Kumpulkan dana awal ${Calc.formatIDR(m.monthlySavings)}/bulan`],
        status: m.progress >= 100 ? 'completed' : 'in_progress',
        sourceRef: { module: 'assets', id: asset.id }
      });
      ws.assets = (ws.assets || []).map(function (x) {
        return x.id === asset.id ? Object.assign({}, x, { linkedGoalId: goalId }) : x;
      });
    }, `Menghubungkan rencana ${asset.name} ke Family Goals.`);
    Finmate.Helpers.showToast('Berhasil dihubungkan ke Family Goals tanpa duplikasi.', 'success');
  }

  function confirmDelete(asset) {
    Finmate.UI.openModal({
      title: 'Hapus Rencana Aset',
      bodyHtml: `<p class="text-sm">Yakin ingin menghapus rencana <strong>${e(asset.name)}</strong>?</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="button" class="btn btn-danger" id="btn-confirm-del-asset">Ya, Hapus</button>
      `,
      onMount: function (modalRoot, close) {
        modalRoot.querySelector('#btn-confirm-del-asset').addEventListener('click', function () {
          Finmate.Store.updateWorkspace(function (ws) {
            ws.assets = (ws.assets || []).filter(function (x) { return x.id !== asset.id; });
          }, `Menghapus rencana aset: ${asset.name}.`);
          close();
          Finmate.Helpers.showToast('Rencana aset dihapus.');
        });
      }
    });
  }

  function bindEvents(rootEl, rerender) {
    const addHouse = rootEl.querySelector('#btn-add-house');
    if (addHouse) addHouse.addEventListener('click', function () { openAssetModal(null, 'house'); });

    const addVehicle = rootEl.querySelector('#btn-add-vehicle');
    if (addVehicle) addVehicle.addEventListener('click', function () { openAssetModal(null, 'vehicle'); });

    const addEmpty = rootEl.querySelector('#btn-add-asset-empty');
    if (addEmpty) addEmpty.addEventListener('click', function () { openAssetModal(null, activeTab === 'vehicle' ? 'vehicle' : 'house'); });

    rootEl.querySelectorAll('[data-asset-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeTab = btn.getAttribute('data-asset-tab');
        rerender();
      });
    });

    rootEl.querySelectorAll('[data-topup-asset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-topup-asset');
        const found = (Finmate.Store.state.workspace.assets || []).find(function (x) { return x.id === id; });
        if (found) openTopupModal(found);
      });
    });

    rootEl.querySelectorAll('[data-link-asset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-link-asset');
        const found = (Finmate.Store.state.workspace.assets || []).find(function (x) { return x.id === id; });
        if (found) linkToFamilyGoals(found);
      });
    });

    rootEl.querySelectorAll('[data-edit-asset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-edit-asset');
        const found = (Finmate.Store.state.workspace.assets || []).find(function (x) { return x.id === id; });
        if (found) openAssetModal(found);
      });
    });

    rootEl.querySelectorAll('[data-delete-asset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-delete-asset');
        const found = (Finmate.Store.state.workspace.assets || []).find(function (x) { return x.id === id; });
        if (found) confirmDelete(found);
      });
    });
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.HouseVehicle = {
    render,
    bindEvents
  };
})(window);
