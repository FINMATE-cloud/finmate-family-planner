/* ==========================================================================
   FINMATE – Dashboard View (Phase 1)
   Displays Family Profile, Goal Metrics, Financial Progress, Deadlines,
   Quick Planning Status, and Recent Activities from actual workspace data
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;
  const Calc = Finmate.Calc;

  function getUpcomingDeadlines(ws) {
    const items = [];
    const goalIds = new Set((ws.goals || []).map(function (g) { return g.id; }));

    (ws.goals || []).forEach(function (g) {
      if (g.deadline && g.status !== 'completed') {
        items.push({
          title: g.title,
          category: g.category || 'Family Goal',
          deadline: g.deadline,
          progress: Calc.calcProgress(g.currentAmount, g.targetAmount)
        });
      }
    });
    (ws.assets || []).forEach(function (a) {
      if (a.targetDate && !(a.linkedGoalId && goalIds.has(a.linkedGoalId))) {
        const m = Calc.calcAssetMetrics(a);
        if (m.progress < 100) {
          items.push({
            title: a.name,
            category: a.type === 'vehicle' ? 'Kendaraan' : 'Rumah',
            deadline: a.targetDate,
            progress: m.progress
          });
        }
      }
    });
    (ws.educationFund || []).forEach(function (edu) {
      const td = edu.targetDate || (edu.entryYear ? `${edu.entryYear}-07-01` : '');
      if (td && !(edu.linkedGoalId && goalIds.has(edu.linkedGoalId))) {
        const m = Calc.calcEducationMetrics(edu);
        if (m.progress < 100) {
          items.push({
            title: `Pendidikan ${edu.level} – ${edu.childName}`,
            category: 'Education Fund',
            deadline: td,
            progress: m.progress
          });
        }
      }
    });
    (ws.worshipTravel || []).forEach(function (wt) {
      if (wt.targetDate && !(wt.linkedGoalId && goalIds.has(wt.linkedGoalId))) {
        const p = Calc.calcProgress(wt.currentSavings, wt.estimatedCost);
        if (p < 100) {
          items.push({
            title: wt.title,
            category: wt.category || 'Worship & Travel',
            deadline: wt.targetDate,
            progress: p
          });
        }
      }
    });
    (ws.actionPlans || []).forEach(function (t) {
      if (t.deadline && t.status !== 'completed') {
        items.push({
          title: t.task,
          category: 'Action Plan',
          deadline: t.deadline,
          progress: null
        });
      }
    });

    return items
      .sort(function (a, b) {
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      })
      .slice(0, 5);
  }

  function render(state) {
    const ws = state.workspace;
    const fi = ws.familyIdentity || {};
    const summary = Calc.summarizeWorkspace(ws);
    const deadlines = getUpcomingDeadlines(ws);
    const activities = (ws.activities || []).slice(0, 6);

    const coupleNames = [fi.husband && fi.husband.name, fi.wife && fi.wife.name]
      .filter(Boolean)
      .join(' & ');
    const childrenCount = Array.isArray(fi.children) ? fi.children.length : 0;

    return `
      ${Finmate.UI.renderPageHeader(
        'Dashboard Keluarga',
        'Ringkasan perjalanan visi, target, dan keuangan keluarga Anda.',
        `<button type="button" class="btn btn-secondary" data-nav="family-identity">
           ${Finmate.UI.icon('edit', 15)} Edit Profil Keluarga
         </button>`
      )}

      <!-- Family Profile Banner -->
      <section class="hero-family-card">
        <div class="hero-family-info">
          <div class="hero-family-eyebrow">Profil Keluarga · Kode ${e(ws.familyCode || '—')}</div>
          <h2 class="hero-family-title">${e(fi.familyName || 'Keluarga Kami')}</h2>
          <p class="hero-family-vision">
            ${
              fi.vision
                ? '“' + e(fi.vision) + '”'
                : 'Belum ada visi keluarga. Tambahkan visi bersama pasangan di halaman Family Identity.'
            }
          </p>
          <div class="hero-family-meta">
            <span class="badge">${e(coupleNames || 'Suami & Istri belum diisi')}</span>
            <span class="badge badge-olive">${childrenCount} Anak</span>
            <span class="badge">Mulai: ${e(Finmate.Helpers.formatDateID(fi.planningStartDate))}</span>
          </div>
        </div>
        <div style="min-width: 210px;">
          <div class="text-xs text-muted fw-600" style="text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 6px;">
            Progress Tabungan Total
          </div>
          <div style="display:flex; align-items: baseline; justify-content: space-between; margin-bottom: 6px;">
            <span class="font-serif text-lg fw-700 text-brown">${summary.savingsProgress}%</span>
            <span class="text-xs text-muted">${e(Calc.formatIDR(summary.totalSavings))}</span>
          </div>
          ${Finmate.UI.renderProgressBar(summary.savingsProgress, true)}
          <div class="text-xs text-muted" style="margin-top: 6px;">
            Sisa target: <strong>${e(Calc.formatIDR(summary.savingsRemaining))}</strong>
          </div>
        </div>
      </section>

      <!-- KPI Summary Cards -->
      <section class="kpi-grid">
        ${Finmate.UI.renderKpiCard({
          label: 'Total Goals',
          value: String(summary.totalGoals),
          meta: `${summary.completedGoals} selesai · ${summary.inProgressGoals} berjalan`,
          icon: 'target'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Completed Goals',
          value: String(summary.completedGoals),
          meta: summary.totalGoals > 0
            ? `${Calc.calcProgress(summary.completedGoals, summary.totalGoals)}% dari seluruh goal`
            : 'Belum ada goal tercatat',
          icon: 'check'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'In-Progress Goals',
          value: String(summary.inProgressGoals),
          meta: 'Sedang diperjuangkan bersama',
          icon: 'sparkles'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Financial Target',
          value: Calc.formatIDR(summary.financialTarget),
          meta: `Terkumpul ${Calc.formatIDR(summary.totalSavings)}`,
          progress: summary.savingsProgress,
          icon: 'wallet'
        })}
      </section>

      <!-- Main Dashboard Columns -->
      <div class="dashboard-grid">
        <div class="stack-col">
          <!-- Upcoming Deadlines -->
          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Upcoming Deadlines</h3>
                <p class="card-subtitle">Target terdekat yang perlu menjadi fokus keluarga.</p>
              </div>
              <span class="badge">${deadlines.length} target</span>
            </div>

            ${
              deadlines.length > 0
                ? `<div class="list-stack">
                    ${deadlines
                      .map(function (d) {
                        return `
                          <div class="list-row">
                            <div>
                              <div class="list-row-title">${e(d.title)}</div>
                              <div class="list-row-sub">${e(d.category)} · Tenggat ${e(Finmate.Helpers.formatDateID(d.deadline))}</div>
                            </div>
                            ${
                              d.progress !== null
                                ? `<span class="badge badge-olive">${d.progress}%</span>`
                                : `<span class="badge">Aktif</span>`
                            }
                          </div>
                        `;
                      })
                      .join('')}
                  </div>`
                : Finmate.UI.renderEmptyState({
                    icon: 'calendar',
                    title: 'Belum ada tenggat waktu',
                    description: 'Target dengan batas waktu dari Family Goals dan Action Plan akan muncul otomatis di sini.'
                  })
            }
          </section>

          <!-- Quick Planning Card -->
          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Quick Planning (10–15 Menit)</h3>
                <p class="card-subtitle">Mulai cepat dengan 3 impian keluarga, 3 target finansial, 1 prioritas utama, dan 1 aksi minggu ini.</p>
              </div>
              ${
                ws.quickPlanning && ws.quickPlanning.completedAt
                  ? '<span class="badge badge-success">Selesai</span>'
                  : (ws.quickPlanning && ws.quickPlanning.draftUpdatedAt
                      ? '<span class="badge badge-warning">Draft</span>'
                      : '<span class="badge badge-olive">Siap Dimulai</span>')
              }
            </div>
            ${
              ws.quickPlanning && (ws.quickPlanning.mainPriority || ws.quickPlanning.actionThisWeek)
                ? `<div class="list-stack" style="margin-bottom: var(--space-4);">
                     ${ws.quickPlanning.mainPriority ? `<div class="list-row"><div><div class="list-row-sub">Prioritas Utama</div><div class="list-row-title">${e(ws.quickPlanning.mainPriority)}</div></div></div>` : ''}
                     ${ws.quickPlanning.actionThisWeek ? `<div class="list-row"><div><div class="list-row-sub">Aksi Minggu Ini</div><div class="list-row-title">${e(ws.quickPlanning.actionThisWeek)}</div></div></div>` : ''}
                   </div>`
                : `<div class="notice notice-olive" style="margin-bottom: var(--space-4);">
                     <div>Belum perlu mengisi semua modul sekaligus. Mulai dari Quick Planning 4 langkah untuk menentukan fokus utama minggu ini.</div>
                   </div>`
            }
            <div style="display:flex; gap: 10px; flex-wrap: wrap;">
              <button type="button" class="btn btn-primary" data-nav="quick-planning">
                ${
                  ws.quickPlanning && ws.quickPlanning.completedAt
                    ? 'Lihat & Edit Quick Planning'
                    : (ws.quickPlanning && ws.quickPlanning.draftUpdatedAt ? 'Lanjutkan Draft' : 'Mulai Quick Planning')
                }
              </button>
              <button type="button" class="btn btn-secondary" data-nav="action-plan">
                Buka Action Plan
              </button>
            </div>
          </section>
        </div>

        <!-- Right Column: Evaluation Summary & Recent Activities -->
        <div class="stack-col">
          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Aktivitas &amp; Evaluasi Terbaru</h3>
                <p class="card-subtitle">Status eksekusi Action Plan dan refleksi terakhir keluarga.</p>
              </div>
            </div>
            ${(function () {
              const apList = Array.isArray(ws.actionPlans) ? ws.actionPlans : [];
              const apDone = apList.filter(function (t) { return t.status === 'completed'; }).length;
              const apPct = Calc.calcProgress(apDone, apList.length);
              const latestEval = Array.isArray(ws.evaluations) && ws.evaluations[0] ? ws.evaluations[0] : null;
              return `
                <div class="list-stack">
                  <div class="card-subtle" style="padding: var(--space-3) var(--space-4);">
                    <div style="display:flex; justify-content: space-between; margin-bottom: 6px;">
                      <span class="text-xs fw-600 text-brown">Action Plan (${apDone}/${apList.length} selesai)</span>
                      <span class="text-xs fw-700 text-olive">${apPct}%</span>
                    </div>
                    ${Finmate.UI.renderProgressBar(apPct)}
                  </div>
                  <div class="card-subtle" style="padding: var(--space-3) var(--space-4);">
                    <div class="text-xs fw-600 text-muted">EVALUASI TERAKHIR</div>
                    ${
                      latestEval
                        ? `<div class="text-sm fw-600 text-brown" style="margin-top: 2px;">${e(latestEval.periodLabel)} (${e(latestEval.periodType)})</div>
                           <div class="text-xs text-muted" style="margin-top: 2px;">${e(latestEval.biggestAchievement || latestEval.gratitudeJournal || 'Catatan evaluasi tersimpan.')}</div>`
                        : '<div class="text-sm text-muted" style="margin-top: 2px;">Belum ada evaluasi keluarga.</div>'
                    }
                    <div style="margin-top: 8px;">
                      <button type="button" class="btn btn-secondary btn-sm" data-nav="family-evaluation">
                        ${latestEval ? 'Lihat Riwayat Evaluasi' : 'Tulis Evaluasi Pertama'}
                      </button>
                    </div>
                  </div>
                </div>
              `;
            })()}
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Recent Activities</h3>
                <p class="card-subtitle">Pembaruan terakhir di workspace keluarga.</p>
              </div>
            </div>

            ${
              activities.length > 0
                ? `<div class="list-stack">
                    ${activities
                      .map(function (act) {
                        return `
                          <div class="activity-item">
                            <span class="activity-dot"></span>
                            <div>
                              <div class="text-sm fw-600 text-brown">${e(act.actor)}</div>
                              <div class="text-sm">${e(act.message)}</div>
                              <div class="text-xs text-muted" style="margin-top: 2px;">
                                ${e(Finmate.Helpers.formatRelativeTime(act.createdAt))}
                              </div>
                            </div>
                          </div>
                        `;
                      })
                      .join('')}
                  </div>`
                : '<p class="text-sm text-muted">Belum ada aktivitas tercatat.</p>'
            }
          </section>
        </div>
      </div>
    `;
  }

  function bindEvents() {
    // Navigation buttons are handled globally by Shell
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.Dashboard = {
    render,
    bindEvents
  };
})(window);
