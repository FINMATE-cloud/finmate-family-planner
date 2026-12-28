/* ==========================================================================
   FINMATE – Quick Planning Guided Wizard (Phase 4)
   10-15 min step-by-step setup with Save Draft, Edit & Goal Sync (no duplicates)
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;
  const Calc = Finmate.Calc;

  const STEPS = [
    { num: 1, title: '3 Impian Keluarga' },
    { num: 2, title: '3 Target Keuangan' },
    { num: 3, title: '1 Prioritas Utama' },
    { num: 4, title: '1 Aksi Minggu Ini' }
  ];

  let currentStep = 1;
  let editMode = false;

  function normalizeQP(raw) {
    const qp = raw || {};
    const dreams = Array.isArray(qp.dreams) ? qp.dreams.slice(0, 3) : ['', '', ''];
    while (dreams.length < 3) dreams.push('');

    const targets = Array.isArray(qp.financialTargets) ? qp.financialTargets.slice(0, 3) : [];
    while (targets.length < 3) targets.push({ title: '', amount: 0 });

    return {
      completedAt: qp.completedAt || null,
      draftUpdatedAt: qp.draftUpdatedAt || null,
      dreams,
      financialTargets: targets.map(function (t) {
        return { title: (t && t.title) || '', amount: Calc.parseIDR(t && t.amount) };
      }),
      mainPriority: qp.mainPriority || '',
      actionThisWeek: qp.actionThisWeek || ''
    };
  }

  function render(state) {
    const qp = normalizeQP(state.workspace.quickPlanning);
    const showSummary = Boolean(qp.completedAt) && !editMode;

    return `
      ${Finmate.UI.renderPageHeader(
        'Quick Planning (10–15 Menit)',
        'Mulai perencanaan keluarga secara cepat tanpa perlu mengisi semua modul sekaligus.',
        `<button type="button" class="btn btn-secondary" data-nav="dashboard">Kembali ke Dashboard</button>`
      )}

      ${showSummary ? renderSummary(qp, state.workspace) : renderWizard(qp)}
    `;
  }

  function renderSummary(qp, ws) {
    const filledDreams = qp.dreams.filter(Boolean);
    const filledTargets = qp.financialTargets.filter(function (t) { return t.title || t.amount > 0; });
    const syncedGoalsCount = (ws.goals || []).filter(function (g) {
      return g.sourceRef && g.sourceRef.module === 'quickPlanning';
    }).length;

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <span class="badge badge-success" style="margin-bottom: 6px;">Quick Planning Selesai · ${e(Finmate.Helpers.formatDateID(qp.completedAt))}</span>
            <h2 class="card-title" style="font-size: var(--text-xl);">Ringkasan Rencana Cepat Keluarga</h2>
          </div>
          <div style="display:flex; gap: 8px; flex-wrap: wrap;">
            <button type="button" class="btn btn-secondary" id="btn-qp-edit">Edit Hasil</button>
            <button type="button" class="btn btn-primary" id="btn-qp-sync-goals">
              ${syncedGoalsCount > 0 ? 'Perbarui Sinkron ke Goals & Action Plan' : 'Hubungkan ke Family Goals & Action Plan'}
            </button>
          </div>
        </div>

        <div class="eval-qa-grid">
          <div class="eval-qa-box">
            <div class="text-xs fw-700 text-brown" style="margin-bottom: 6px;">3 Impian Terbesar Keluarga</div>
            ${
              filledDreams.length > 0
                ? filledDreams.map(function (d, i) {
                    return `<div class="text-sm" style="padding: 3px 0;">${i + 1}. ${e(d)}</div>`;
                  }).join('')
                : '<div class="text-sm text-muted">Belum diisi</div>'
            }
          </div>

          <div class="eval-qa-box">
            <div class="text-xs fw-700 text-brown" style="margin-bottom: 6px;">3 Target Keuangan</div>
            ${
              filledTargets.length > 0
                ? filledTargets.map(function (t, i) {
                    return `<div class="text-sm" style="padding: 3px 0;">${i + 1}. ${e(t.title || 'Target Keuangan')} — <strong>${e(Calc.formatIDR(t.amount))}</strong></div>`;
                  }).join('')
                : '<div class="text-sm text-muted">Belum diisi</div>'
            }
          </div>

          <div class="eval-qa-box" style="background: var(--color-beige-soft);">
            <div class="text-xs fw-700 text-brown" style="margin-bottom: 6px;">1 Prioritas Utama</div>
            <div class="text-sm fw-600">${e(qp.mainPriority || 'Belum diisi')}</div>
          </div>

          <div class="eval-qa-box" style="background: var(--color-olive-soft); border-color: #D2DEC8;">
            <div class="text-xs fw-700 text-olive" style="margin-bottom: 6px;">1 Tindakan Minggu Ini</div>
            <div class="text-sm fw-600">${e(qp.actionThisWeek || 'Belum diisi')}</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderWizard(qp) {
    const progressPct = Math.round((currentStep / STEPS.length) * 100);

    return `
      <div class="card">
        <div style="display:flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <span class="text-xs fw-700 text-brown">Langkah ${currentStep} dari ${STEPS.length}</span>
          <span class="text-xs text-muted">${progressPct}% selesai</span>
        </div>
        ${Finmate.UI.renderProgressBar(progressPct)}

        <div class="stepper-bar" style="margin-top: var(--space-4);">
          ${STEPS.map(function (s) {
            const cls = s.num === currentStep ? 'is-active' : (s.num < currentStep ? 'is-done' : '');
            return `
              <button type="button" class="stepper-step ${cls}" data-qp-step="${s.num}">
                <span class="stepper-num">${s.num}</span>
                <span class="text-xs fw-600 text-brown">${e(s.title)}</span>
              </button>
            `;
          }).join('')}
        </div>

        <form id="qp-form" novalidate>
          ${renderStepBody(qp)}

          <div class="divider"></div>

          <div style="display:flex; justify-content: space-between; gap: 10px; flex-wrap: wrap;">
            <div style="display:flex; gap: 8px;">
              ${currentStep > 1 ? '<button type="button" class="btn btn-secondary" id="btn-qp-prev">Sebelumnya</button>' : ''}
              <button type="button" class="btn btn-ghost" id="btn-qp-draft">Save Draft</button>
            </div>
            <div>
              ${
                currentStep < 4
                  ? '<button type="button" class="btn btn-primary" id="btn-qp-next">Lanjut →</button>'
                  : '<button type="submit" class="btn btn-olive btn-lg">Finish Planning</button>'
              }
            </div>
          </div>
        </form>
      </div>
    `;
  }

  function renderStepBody(qp) {
    if (currentStep === 1) {
      return `
        <div class="list-stack">
          <div>
            <h3 class="card-title">Langkah 1: Tiga Impian Terbesar Keluarga</h3>
            <p class="card-subtitle">Tuliskan 3 hal besar yang ingin Anda dan pasangan wujudkan bersama.</p>
          </div>
          <div class="form-group">
            <label class="form-label" for="qp-d1">Impian 1</label>
            <input class="form-control" id="qp-d1" name="dream0" type="text" value="${e(qp.dreams[0])}" placeholder="Contoh: Memiliki rumah sendiri yang nyaman" />
          </div>
          <div class="form-group">
            <label class="form-label" for="qp-d2">Impian 2</label>
            <input class="form-control" id="qp-d2" name="dream1" type="text" value="${e(qp.dreams[1])}" placeholder="Contoh: Berangkat Umrah bersama keluarga" />
          </div>
          <div class="form-group">
            <label class="form-label" for="qp-d3">Impian 3</label>
            <input class="form-control" id="qp-d3" name="dream2" type="text" value="${e(qp.dreams[2])}" placeholder="Contoh: Dana pendidikan anak aman hingga kuliah" />
          </div>
        </div>
      `;
    }

    if (currentStep === 2) {
      return `
        <div class="list-stack">
          <div>
            <h3 class="card-title">Langkah 2: Tiga Target Keuangan</h3>
            <p class="card-subtitle">Tentukan 3 target nominal yang paling penting untuk dikejar.</p>
          </div>
          ${[0, 1, 2].map(function (idx) {
            const t = qp.financialTargets[idx] || { title: '', amount: 0 };
            return `
              <div class="form-grid">
                <div class="form-group">
                  <label class="form-label" for="qp-ft-t-${idx}">Target Keuangan ${idx + 1}</label>
                  <input class="form-control" id="qp-ft-t-${idx}" name="ftTitle${idx}" type="text" value="${e(t.title)}" placeholder="Contoh: Dana Darurat 6 Bulan" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="qp-ft-a-${idx}">Nominal Target (Rp)</label>
                  <input class="form-control" id="qp-ft-a-${idx}" name="ftAmount${idx}" type="number" min="0" step="500000" value="${Calc.parseIDR(t.amount)}" placeholder="50000000" />
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    if (currentStep === 3) {
      return `
        <div class="list-stack">
          <div>
            <h3 class="card-title">Langkah 3: Satu Prioritas Utama</h3>
            <p class="card-subtitle">Jika hanya boleh fokus pada satu hal terlebih dahulu tahun ini, apa prioritas terpenting keluarga?</p>
          </div>
          <div class="form-group">
            <label class="form-label" for="qp-priority">Prioritas Utama Keluarga</label>
            <textarea class="form-control" id="qp-priority" name="mainPriority" placeholder="Contoh: Melengkapi Dana Darurat sebesar Rp 60.000.000 sebelum mengambil KPR.">${e(qp.mainPriority)}</textarea>
          </div>
        </div>
      `;
    }

    return `
      <div class="list-stack">
        <div>
          <h3 class="card-title">Langkah 4: Satu Tindakan yang Dimulai Minggu Ini</h3>
          <p class="card-subtitle">Langkah kecil pertama yang paling realistis untuk langsung dilakukan minggu ini.</p>
        </div>
        <div class="form-group">
          <label class="form-label" for="qp-action">Tindakan Minggu Ini</label>
          <textarea class="form-control" id="qp-action" name="actionThisWeek" placeholder="Contoh: Duduk bersama hari Sabtu untuk mencatat pengeluaran bulanan & membuat rekening khusus tabungan.">${e(qp.actionThisWeek)}</textarea>
        </div>
      </div>
    `;
  }

  function captureStepIntoDraft(form, ws) {
    if (!form || !ws) return;
    const qp = normalizeQP(ws.quickPlanning);
    const fd = new FormData(form);

    if (currentStep === 1) {
      qp.dreams = [
        String(fd.get('dream0') || '').trim(),
        String(fd.get('dream1') || '').trim(),
        String(fd.get('dream2') || '').trim()
      ];
    } else if (currentStep === 2) {
      qp.financialTargets = [0, 1, 2].map(function (i) {
        return {
          title: String(fd.get('ftTitle' + i) || '').trim(),
          amount: Calc.parseIDR(fd.get('ftAmount' + i))
        };
      });
    } else if (currentStep === 3) {
      qp.mainPriority = String(fd.get('mainPriority') || '').trim();
    } else if (currentStep === 4) {
      qp.actionThisWeek = String(fd.get('actionThisWeek') || '').trim();
    }

    qp.draftUpdatedAt = new Date().toISOString();
    ws.quickPlanning = qp;
  }

  function syncQuickPlanningToGoals() {
    let addedGoals = 0;
    let updatedGoals = 0;
    let syncedAction = false;

    Finmate.Store.updateWorkspace(function (ws) {
      const qp = normalizeQP(ws.quickPlanning);
      ws.goals = ws.goals || [];
      ws.actionPlans = ws.actionPlans || [];

      qp.financialTargets.forEach(function (t, idx) {
        if (!t.title || t.amount <= 0) return;
        const refKey = 'qp_target_' + idx;
        const existing = ws.goals.find(function (g) {
          return g.sourceRef && g.sourceRef.module === 'quickPlanning' && g.sourceRef.key === refKey;
        });
        if (existing) {
          existing.title = t.title;
          existing.targetAmount = t.amount;
          updatedGoals++;
        } else {
          ws.goals.unshift({
            id: Finmate.Helpers.generateId('goal'),
            period: '1_year',
            title: t.title,
            category: 'Keuangan',
            description: 'Dibuat dari Quick Planning keluarga.',
            targetAmount: t.amount,
            currentAmount: 0,
            deadline: '',
            priority: idx === 0 ? 'Tinggi' : 'Sedang',
            responsible: 'Suami & Istri',
            actionSteps: [],
            status: 'in_progress',
            sourceRef: { module: 'quickPlanning', key: refKey }
          });
          addedGoals++;
        }
      });

      if (qp.actionThisWeek) {
        const existingAct = ws.actionPlans.find(function (a) {
          return a.sourceRef && a.sourceRef.module === 'quickPlanning' && a.sourceRef.key === 'qp_action_week';
        });
        if (existingAct) {
          existingAct.task = qp.actionThisWeek;
        } else {
          ws.actionPlans.unshift({
            id: Finmate.Helpers.generateId('actp'),
            task: qp.actionThisWeek,
            description: qp.mainPriority ? 'Prioritas utama: ' + qp.mainPriority : 'Aksi minggu ini dari Quick Planning.',
            goalId: '',
            responsible: 'Bersama',
            startDate: Finmate.Helpers.todayISO(),
            deadline: '',
            status: 'not_started',
            notes: '',
            sourceRef: { module: 'quickPlanning', key: 'qp_action_week' }
          });
        }
        syncedAction = true;
      }
    }, 'Menghubungkan hasil Quick Planning ke Family Goals & Action Plan.');

    Finmate.Helpers.showToast(
      `Sinkron selesai: ${addedGoals} goal baru, ${updatedGoals} goal diperbarui${syncedAction ? ', 1 aksi minggu ini tersinkron' : ''}.`,
      'success'
    );
  }

  function bindEvents(rootEl, rerender) {
    const form = rootEl.querySelector('#qp-form');

    rootEl.querySelectorAll('[data-qp-step]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (form) {
          Finmate.Store.updateWorkspace(function (ws) { captureStepIntoDraft(form, ws); });
        }
        currentStep = Number(btn.getAttribute('data-qp-step'));
        rerender();
      });
    });

    const prevBtn = rootEl.querySelector('#btn-qp-prev');
    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        if (form) {
          Finmate.Store.updateWorkspace(function (ws) { captureStepIntoDraft(form, ws); });
        }
        currentStep = Math.max(1, currentStep - 1);
        rerender();
      });
    }

    const nextBtn = rootEl.querySelector('#btn-qp-next');
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        if (form) {
          Finmate.Store.updateWorkspace(function (ws) { captureStepIntoDraft(form, ws); });
        }
        currentStep = Math.min(4, currentStep + 1);
        rerender();
      });
    }

    const draftBtn = rootEl.querySelector('#btn-qp-draft');
    if (draftBtn && form) {
      draftBtn.addEventListener('click', function () {
        Finmate.Store.updateWorkspace(function (ws) {
          captureStepIntoDraft(form, ws);
        }, 'Menyimpan draft Quick Planning.');
        Finmate.Helpers.showToast('Draft Quick Planning tersimpan. Anda bisa melanjutkan kapan saja.', 'success');
      });
    }

    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        Finmate.Store.updateWorkspace(function (ws) {
          captureStepIntoDraft(form, ws);
          ws.quickPlanning.completedAt = new Date().toISOString();
        }, 'Menyelesaikan Quick Planning keluarga.');
        editMode = false;
        currentStep = 1;
        Finmate.Helpers.showToast('Quick Planning selesai disimpan!', 'success');
      });
    }

    const editBtn = rootEl.querySelector('#btn-qp-edit');
    if (editBtn) {
      editBtn.addEventListener('click', function () {
        editMode = true;
        currentStep = 1;
        rerender();
      });
    }

    const syncBtn = rootEl.querySelector('#btn-qp-sync-goals');
    if (syncBtn) {
      syncBtn.addEventListener('click', syncQuickPlanningToGoals);
    }
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.QuickPlanning = {
    render,
    bindEvents
  };
})(window);
