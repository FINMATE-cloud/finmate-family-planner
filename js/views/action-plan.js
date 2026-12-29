/* ==========================================================================
   FINMATE – Family Action Plan View (Phase 4)
   List & Kanban Views, Family Goals relation, status/responsible filters
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;
  const Calc = Finmate.Calc;

  const STATUSES = [
    { id: 'not_started', label: 'Belum Dimulai', badge: 'badge' },
    { id: 'in_progress', label: 'Berjalan', badge: 'badge-warning' },
    { id: 'completed', label: 'Selesai', badge: 'badge-success' },
    { id: 'postponed', label: 'Ditunda', badge: 'badge-danger' }
  ];

  const RESPONSIBLES = ['Suami', 'Istri', 'Bersama'];

  let viewMode = 'list'; // list | kanban
  let filterStatus = 'all';
  let filterResponsible = 'all';

  function getStatusMeta(statusId) {
    return STATUSES.find(function (s) { return s.id === statusId; }) || STATUSES[0];
  }

  function getGoalTitle(goals, goalId) {
    if (!goalId) return '';
    const found = (goals || []).find(function (g) { return g.id === goalId; });
    return found ? found.title : '';
  }

  function render(state) {
    const tasks = Array.isArray(state.workspace.actionPlans) ? state.workspace.actionPlans : [];
    const goals = Array.isArray(state.workspace.goals) ? state.workspace.goals : [];

    const filtered = tasks.filter(function (t) {
      if (filterStatus !== 'all' && t.status !== filterStatus) return false;
      if (filterResponsible !== 'all' && t.responsible !== filterResponsible) return false;
      return true;
    });

    const total = tasks.length;
    const completed = tasks.filter(function (t) { return t.status === 'completed'; }).length;
    const inProgress = tasks.filter(function (t) { return t.status === 'in_progress'; }).length;
    const progressPct = Calc.calcProgress(completed, total);

    return `
      ${Finmate.UI.renderPageHeader(
        'Family Action Plan',
        'Ubah target besar keluarga menjadi langkah nyata dengan penanggung jawab dan tenggat yang jelas.',
        `<button type="button" class="btn btn-primary" id="btn-add-task">
           ${Finmate.UI.icon('plus', 15)} Tambah Aktivitas
         </button>`
      )}

      <section class="kpi-grid" style="margin-bottom: var(--space-6);">
        ${Finmate.UI.renderKpiCard({
          label: 'Total Aktivitas',
          value: String(total),
          meta: `${completed} selesai · ${inProgress} berjalan`,
          icon: 'check'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Progress Eksekusi',
          value: `${progressPct}%`,
          meta: total > 0 ? `${completed} dari ${total} aktivitas selesai` : 'Belum ada aktivitas',
          progress: progressPct,
          icon: 'sparkles'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Sedang Berjalan',
          value: String(inProgress),
          meta: 'Fokus eksekusi saat ini',
          icon: 'target'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Terhubung ke Goals',
          value: String(tasks.filter(function (t) { return Boolean(t.goalId); }).length),
          meta: 'Sinkron dengan Family Goals',
          icon: 'calendar'
        })}
      </section>

      <div class="filter-bar">
        <div class="tab-pills">
          <button type="button" class="tab-pill ${viewMode === 'list' ? 'is-active' : ''}" data-ap-view="list">
            List View
          </button>
          <button type="button" class="tab-pill ${viewMode === 'kanban' ? 'is-active' : ''}" data-ap-view="kanban">
            Kanban View
          </button>
        </div>

        <div class="filter-controls">
          <select class="form-control" id="ap-filter-status" aria-label="Filter status">
            <option value="all">Semua Status</option>
            ${STATUSES.map(function (s) {
              return `<option value="${s.id}" ${filterStatus === s.id ? 'selected' : ''}>${e(s.label)}</option>`;
            }).join('')}
          </select>
          <select class="form-control" id="ap-filter-resp" aria-label="Filter penanggung jawab">
            <option value="all">Semua Penanggung Jawab</option>
            ${RESPONSIBLES.map(function (r) {
              return `<option value="${e(r)}" ${filterResponsible === r ? 'selected' : ''}>${e(r)}</option>`;
            }).join('')}
          </select>
        </div>
      </div>

      ${
        filtered.length === 0
          ? `<div class="card">
              ${Finmate.UI.renderEmptyState({
                icon: 'check',
                title: tasks.length === 0 ? 'Belum ada rencana aksi keluarga' : 'Tidak ada aktivitas sesuai filter',
                description: tasks.length === 0
                  ? 'Contoh: "Buka rekening khusus Dana Darurat" atau "Survei biaya pendaftaran TK".'
                  : 'Ubah filter status atau penanggung jawab untuk melihat aktivitas lain.',
                actionHtml: tasks.length === 0
                  ? '<button type="button" class="btn btn-primary" id="btn-add-task-empty">Buat Aktivitas Pertama</button>'
                  : '<button type="button" class="btn btn-secondary" id="btn-reset-ap-filter">Reset Filter</button>'
              })}
            </div>`
          : (viewMode === 'kanban' ? renderKanban(filtered, goals) : renderList(filtered, goals))
      }
    `;
  }

  function renderList(tasks, goals) {
    return `
      <div class="list-stack">
        ${tasks.map(function (t) {
          const st = getStatusMeta(t.status);
          const goalTitle = getGoalTitle(goals, t.goalId);
          const badgeTone = t.status === 'completed'
            ? 'badge-success'
            : (t.status === 'in_progress' ? 'badge-terracotta' : (t.status === 'postponed' ? 'badge-warning' : 'badge-blue'));
          return `
            <article class="action-check-row status-${e(t.status || 'not_started')}">
              <div style="flex:1; min-width: 220px;">
                <div style="display:flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px;">
                  <span class="badge ${badgeTone}">${e(st.label)}</span>
                  <span class="badge badge-olive">${e(t.responsible || 'Bersama')}</span>
                  ${goalTitle ? `<span class="badge">Goal: ${e(goalTitle)}</span>` : ''}
                </div>
                <h3 style="font-size: var(--text-lg); ${t.status === 'completed' ? 'text-decoration: line-through; opacity: 0.72;' : ''}">
                  ${e(t.task)}
                </h3>
                ${t.description ? `<p class="text-sm text-muted" style="margin-top: 4px;">${e(t.description)}</p>` : ''}
                <div class="text-xs text-muted" style="margin-top: 8px; display:flex; gap: 12px; flex-wrap: wrap;">
                  <span>Mulai: <strong>${e(t.startDate ? Finmate.Helpers.formatDateID(t.startDate) : '—')}</strong></span>
                  <span>Deadline: <strong>${e(t.deadline ? Finmate.Helpers.formatDateID(t.deadline) : '—')}</strong></span>
                </div>
                ${t.notes ? `<div class="text-xs text-muted" style="margin-top: 6px; font-style: italic;">Catatan: ${e(t.notes)}</div>` : ''}
              </div>

              <div style="display:flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <select class="form-control" data-quick-status="${e(t.id)}" aria-label="Ubah status" style="width:auto; padding: 0.4rem 0.65rem; font-size: var(--text-xs);">
                  ${STATUSES.map(function (s) {
                    return `<option value="${s.id}" ${t.status === s.id ? 'selected' : ''}>${e(s.label)}</option>`;
                  }).join('')}
                </select>
                <button type="button" class="btn btn-secondary btn-sm" data-edit-task="${e(t.id)}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" data-delete-task="${e(t.id)}">Hapus</button>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderKanban(tasks, goals) {
    return `
      <div class="kanban-grid">
        ${STATUSES.map(function (col) {
          const colTasks = tasks.filter(function (t) { return t.status === col.id; });
          return `
            <section class="kanban-col">
              <div class="kanban-col-header">
                <span class="text-sm fw-700 text-brown">${e(col.label)}</span>
                <span class="badge ${col.badge}">${colTasks.length}</span>
              </div>
              ${
                colTasks.length > 0
                  ? colTasks.map(function (t) {
                      const goalTitle = getGoalTitle(goals, t.goalId);
                      return `
                        <div class="kanban-card">
                          <div style="display:flex; justify-content: space-between; gap: 6px; align-items: center;">
                            <span class="badge badge-olive">${e(t.responsible || 'Bersama')}</span>
                            <span class="text-xs text-muted">${e(t.deadline ? Finmate.Helpers.formatDateID(t.deadline) : '—')}</span>
                          </div>
                          <div class="text-sm fw-600 text-brown">${e(t.task)}</div>
                          ${goalTitle ? `<div class="text-xs text-olive">Target: ${e(goalTitle)}</div>` : ''}
                          ${t.description ? `<p class="text-xs text-muted">${e(t.description)}</p>` : ''}
                          <div style="display:flex; gap: 6px; margin-top: 6px; align-items: center;">
                            <select class="form-control" data-quick-status="${e(t.id)}" aria-label="Pindah status" style="padding: 0.3rem 0.5rem; font-size: 0.72rem;">
                              ${STATUSES.map(function (s) {
                                return `<option value="${s.id}" ${t.status === s.id ? 'selected' : ''}>${e(s.label)}</option>`;
                              }).join('')}
                            </select>
                            <button type="button" class="btn btn-ghost btn-sm" data-edit-task="${e(t.id)}" title="Edit">${Finmate.UI.icon('edit', 13)}</button>
                            <button type="button" class="btn btn-ghost btn-sm text-danger" data-delete-task="${e(t.id)}" title="Hapus">${Finmate.UI.icon('trash', 13)}</button>
                          </div>
                        </div>
                      `;
                    }).join('')
                  : '<p class="text-xs text-muted" style="text-align:center; padding: 1rem 0;">Kosong</p>'
              }
            </section>
          `;
        }).join('')}
      </div>
    `;
  }

  function openTaskModal(existing) {
    const isEdit = Boolean(existing);
    const goals = (Finmate.Store.state.workspace && Finmate.Store.state.workspace.goals) || [];
    const t = existing || {
      task: '',
      description: '',
      goalId: '',
      responsible: 'Bersama',
      startDate: Finmate.Helpers.todayISO(),
      deadline: '',
      status: 'not_started',
      notes: ''
    };

    Finmate.UI.openModal({
      title: isEdit ? 'Edit Aktivitas Action Plan' : 'Tambah Aktivitas Baru',
      bodyHtml: `
        <form id="ap-form" class="list-stack" novalidate>
          <div class="form-group">
            <label class="form-label" for="ap-task">Judul Aktivitas</label>
            <input class="form-control" id="ap-task" name="task" type="text" value="${e(t.task)}" placeholder="Contoh: Buka rekening khusus dana darurat" required />
          </div>

          <div class="form-group">
            <label class="form-label" for="ap-goal">Relasi ke Family Goal (Opsional)</label>
            <select class="form-control" id="ap-goal" name="goalId">
              <option value="">— Tidak terhubung ke goal tertentu —</option>
              ${goals.map(function (g) {
                return `<option value="${e(g.id)}" ${t.goalId === g.id ? 'selected' : ''}>${e(g.title)}</option>`;
              }).join('')}
            </select>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="ap-resp">Penanggung Jawab</label>
              <select class="form-control" id="ap-resp" name="responsible">
                ${RESPONSIBLES.map(function (r) {
                  return `<option value="${e(r)}" ${t.responsible === r ? 'selected' : ''}>${e(r)}</option>`;
                }).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="ap-status">Status</label>
              <select class="form-control" id="ap-status" name="status">
                ${STATUSES.map(function (s) {
                  return `<option value="${s.id}" ${t.status === s.id ? 'selected' : ''}>${e(s.label)}</option>`;
                }).join('')}
              </select>
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="ap-start">Tanggal Mulai</label>
              <input class="form-control" id="ap-start" name="startDate" type="date" value="${e(t.startDate || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="ap-deadline">Deadline</label>
              <input class="form-control" id="ap-deadline" name="deadline" type="date" value="${e(t.deadline || '')}" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="ap-desc">Deskripsi (Opsional)</label>
            <textarea class="form-control" id="ap-desc" name="description" style="min-height: 68px;" placeholder="Detail langkah yang perlu dilakukan...">${e(t.description || '')}</textarea>
          </div>

          <div class="form-group">
            <label class="form-label" for="ap-notes">Catatan (Opsional)</label>
            <input class="form-control" id="ap-notes" name="notes" type="text" value="${e(t.notes || '')}" placeholder="Catatan tambahan atau kendala" />
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="ap-form" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Simpan Aktivitas'}</button>
      `,
      onMount: function (modalRoot, close) {
        const form = modalRoot.querySelector('#ap-form');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const fd = new FormData(form);
          const task = String(fd.get('task') || '').trim();
          if (!task) {
            Finmate.Helpers.showToast('Judul aktivitas wajib diisi.', 'danger');
            return;
          }

          const payload = {
            id: isEdit ? t.id : Finmate.Helpers.generateId('actp'),
            task,
            description: String(fd.get('description') || '').trim(),
            goalId: String(fd.get('goalId') || ''),
            responsible: String(fd.get('responsible') || 'Bersama'),
            startDate: String(fd.get('startDate') || ''),
            deadline: String(fd.get('deadline') || ''),
            status: String(fd.get('status') || 'not_started'),
            notes: String(fd.get('notes') || '').trim(),
            sourceRef: isEdit ? (t.sourceRef || null) : null
          };

          Finmate.Store.updateWorkspace(function (ws) {
            ws.actionPlans = ws.actionPlans || [];
            if (isEdit) {
              ws.actionPlans = ws.actionPlans.map(function (x) { return x.id === t.id ? payload : x; });
            } else {
              ws.actionPlans.unshift(payload);
            }
          }, isEdit ? `Memperbarui aktivitas: ${task}.` : `Menambahkan aktivitas: ${task}.`);

          close();
          Finmate.Helpers.showToast(isEdit ? 'Aktivitas diperbarui.' : 'Aktivitas ditambahkan.', 'success');
        });
      }
    });
  }

  function confirmDelete(task) {
    Finmate.UI.openModal({
      title: 'Hapus Aktivitas',
      bodyHtml: `<p class="text-sm">Yakin ingin menghapus aktivitas <strong>${e(task.task)}</strong>?</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="button" class="btn btn-danger" id="btn-confirm-del-ap">Ya, Hapus</button>
      `,
      onMount: function (modalRoot, close) {
        modalRoot.querySelector('#btn-confirm-del-ap').addEventListener('click', function () {
          Finmate.Store.updateWorkspace(function (ws) {
            ws.actionPlans = (ws.actionPlans || []).filter(function (x) { return x.id !== task.id; });
          }, `Menghapus aktivitas: ${task.task}.`);
          close();
          Finmate.Helpers.showToast('Aktivitas dihapus.');
        });
      }
    });
  }

  function bindEvents(rootEl, rerender) {
    const addBtn = rootEl.querySelector('#btn-add-task');
    if (addBtn) addBtn.addEventListener('click', function () { openTaskModal(null); });

    const emptyAdd = rootEl.querySelector('#btn-add-task-empty');
    if (emptyAdd) emptyAdd.addEventListener('click', function () { openTaskModal(null); });

    const resetBtn = rootEl.querySelector('#btn-reset-ap-filter');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        filterStatus = 'all';
        filterResponsible = 'all';
        rerender();
      });
    }

    rootEl.querySelectorAll('[data-ap-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        viewMode = btn.getAttribute('data-ap-view');
        rerender();
      });
    });

    const stSel = rootEl.querySelector('#ap-filter-status');
    if (stSel) {
      stSel.addEventListener('change', function () {
        filterStatus = stSel.value;
        rerender();
      });
    }

    const respSel = rootEl.querySelector('#ap-filter-resp');
    if (respSel) {
      respSel.addEventListener('change', function () {
        filterResponsible = respSel.value;
        rerender();
      });
    }

    rootEl.querySelectorAll('[data-quick-status]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        const id = sel.getAttribute('data-quick-status');
        const nextStatus = sel.value;
        const meta = getStatusMeta(nextStatus);
        Finmate.Store.updateWorkspace(function (ws) {
          ws.actionPlans = (ws.actionPlans || []).map(function (x) {
            return x.id === id ? Object.assign({}, x, { status: nextStatus }) : x;
          });
        }, `Mengubah status aktivitas menjadi ${meta.label}.`);
        Finmate.Helpers.showToast(`Status diubah ke ${meta.label}.`, 'success');
      });
    });

    rootEl.querySelectorAll('[data-edit-task]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-edit-task');
        const found = (Finmate.Store.state.workspace.actionPlans || []).find(function (x) { return x.id === id; });
        if (found) openTaskModal(found);
      });
    });

    rootEl.querySelectorAll('[data-delete-task]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-delete-task');
        const found = (Finmate.Store.state.workspace.actionPlans || []).find(function (x) { return x.id === id; });
        if (found) confirmDelete(found);
      });
    });
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.ActionPlan = {
    STATUSES,
    RESPONSIBLES,
    render,
    bindEvents
  };
})(window);
