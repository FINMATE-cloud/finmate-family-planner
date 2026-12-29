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

      <!-- Dark Olive Premium Hero Banner -->
      <section class="hero-family-card">
        <div class="hero-family-info">
          <div class="hero-family-eyebrow">Family Workspace · Kode ${e(ws.familyCode || '—')}</div>
          <h2 class="hero-family-title">${e(fi.familyName || 'Keluarga Kami')}</h2>
          <p class="hero-family-vision">
            ${
              fi.vision
                ? '“' + e(fi.vision) + '”'
                : 'Belum ada visi keluarga. Tambahkan visi bersama pasangan di halaman Family Identity.'
            }
          </p>
          <div class="hero-family-meta">
            <span class="hero-meta-pill">${e(coupleNames || 'Suami & Istri belum diisi')}</span>
            <span class="hero-meta-pill">${childrenCount} Anak</span>
            <span class="hero-meta-pill">Mulai ${e(Finmate.Helpers.formatDateID(fi.planningStartDate))}</span>
          </div>
        </div>
        <div class="hero-ring-card">
          ${Finmate.UI.renderProgressRing(summary.savingsProgress, 96, true)}
          <div>
            <div class="text-xs fw-600" style="text-transform: uppercase; letter-spacing: 0.08em; color: #DFC38D;">
              Total Tabungan Keluarga
            </div>
            <div class="hero-savings-num" style="margin-top: 4px;">
              ${e(Calc.formatIDR(summary.totalSavings))}
            </div>
            <div class="text-xs" style="margin-top: 4px; color: #F0ECE1;">
              Sisa target: <strong style="color:#FFFFFF;">${e(Calc.formatIDR(summary.savingsRemaining))}</strong>
            </div>
          </div>
        </div>
      </section>

      <!-- Distinct Tinted Quick Action Dock -->
      <section class="quick-action-dock" aria-label="Aksi cepat">
        <button type="button" class="quick-action-tile qa-olive" data-nav="quick-planning">
          <span class="quick-action-icon">${Finmate.UI.icon('sparkles', 19)}</span>
          <div>
            <div class="text-sm fw-700 text-brown">Quick Planning</div>
            <div class="text-xs text-muted">Mulai cepat 10 menit</div>
          </div>
        </button>
        <button type="button" class="quick-action-tile qa-terracotta" data-nav="family-goals">
          <span class="quick-action-icon" style="color: var(--color-terracotta-dark);">${Finmate.UI.icon('target', 19)}</span>
          <div>
            <div class="text-sm fw-700 text-brown">Family Goals</div>
            <div class="text-xs text-muted">Target 1, 3 &amp; 5 tahun</div>
          </div>
        </button>
        <button type="button" class="quick-action-tile qa-blue" data-nav="financial-planner">
          <span class="quick-action-icon" style="color: var(--color-blue);">${Finmate.UI.icon('wallet', 19)}</span>
          <div>
            <div class="text-sm fw-700 text-brown">Financial Planner</div>
            <div class="text-xs text-muted">Dana darurat &amp; investasi</div>
          </div>
        </button>
        <button type="button" class="quick-action-tile qa-gold" data-nav="export-center">
          <span class="quick-action-icon" style="color: var(--color-gold-dark);">${Finmate.UI.icon('download', 19)}</span>
          <div>
            <div class="text-sm fw-700 text-brown">Export PDF &amp; Excel</div>
            <div class="text-xs text-muted">A4 printable &amp; 10 sheet</div>
          </div>
        </button>
      </section>

      <!-- Guided Family Setup Progress Strip -->
      ${(function () {
        const steps = [
          { label: 'Profil & Visi Keluarga', done: Boolean(fi.vision && (fi.husband && fi.husband.name || fi.wife && fi.wife.name)), route: 'family-identity' },
          { label: 'Quick Planning', done: Boolean(ws.quickPlanning && ws.quickPlanning.completedAt), route: 'quick-planning' },
          { label: 'Family Goals', done: (ws.goals || []).length > 0, route: 'family-goals' },
          { label: 'Financial Planner', done: Boolean(ws.financial && (ws.financial.items || []).length > 0), route: 'financial-planner' },
          { label: 'Action Plan', done: (ws.actionPlans || []).length > 0, route: 'action-plan' }
        ];
        const doneCount = steps.filter(function (s) { return s.done; }).length;
        const setupPct = Calc.calcProgress(doneCount, steps.length);
        return `
          <section class="onboarding-strip">
            <div style="display:flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 8px;">
              <div>
                <div class="text-sm fw-700 text-brown">Panduan Kelengkapan Perencanaan Keluarga</div>
                <div class="text-xs text-muted">Klik langkah mana saja untuk langsung mengisi — fleksibel, tidak wajib sekaligus.</div>
              </div>
              <span class="badge badge-olive">${doneCount}/${steps.length} Langkah (${setupPct}%)</span>
            </div>
            ${Finmate.UI.renderProgressBar(setupPct)}
            <div class="onboarding-pills">
              ${steps.map(function (st) {
                return `<button type="button" class="onboarding-pill ${st.done ? 'is-done' : ''}" data-nav="${st.route}">
                  <span>${st.done ? '✓' : '○'}</span><span>${e(st.label)}</span>
                </button>`;
              }).join('')}
            </div>
          </section>
        `;
      })()}

      <!-- KPI Summary Cards with Distinct Identities -->
      <section class="kpi-grid-featured">
        ${Finmate.UI.renderKpiCard({
          label: 'Total Goals',
          value: String(summary.totalGoals),
          meta: `${summary.completedGoals} selesai · ${summary.inProgressGoals} berjalan`,
          icon: 'target',
          tone: 'olive'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Completed Goals',
          value: String(summary.completedGoals),
          meta: summary.totalGoals > 0
            ? `${Calc.calcProgress(summary.completedGoals, summary.totalGoals)}% tercapai`
            : 'Belum ada goal tercatat',
          icon: 'check',
          tone: 'green'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'In-Progress Goals',
          value: String(summary.inProgressGoals),
          meta: 'Sedang diperjuangkan',
          icon: 'sparkles',
          tone: 'terracotta'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Financial Target',
          value: Calc.formatIDR(summary.financialTarget),
          meta: `Terkumpul ${Calc.formatIDR(summary.totalSavings)} (${summary.savingsProgress}%)`,
          progress: summary.savingsProgress,
          icon: 'wallet',
          tone: 'gold'
        })}
      </section>

      <!-- Main Dashboard Columns -->
      <div class="dashboard-grid">
        <div class="stack-col">
          <!-- Interactive Module Progress Breakdown -->
          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Ringkasan Progress Per Modul</h3>
                <p class="card-subtitle">Klik modul untuk langsung melihat atau memperbarui rincian target.</p>
              </div>
            </div>
            ${(function () {
              const gCur = (ws.goals || []).reduce(function (s, x) { return s + Calc.parseIDR(x.currentAmount); }, 0);
              const gTar = (ws.goals || []).reduce(function (s, x) { return s + Calc.parseIDR(x.targetAmount); }, 0);
              const fItems = (ws.financial && ws.financial.items) || [];
              const fCur = fItems.reduce(function (s, x) { return s + Calc.parseIDR(x.currentAmount); }, 0);
              const fTar = fItems.reduce(function (s, x) { return s + Calc.parseIDR(x.targetAmount); }, 0);
              const aCur = (ws.assets || []).reduce(function (s, x) { return s + Calc.calcAssetMetrics(x).currentSavings; }, 0);
              const aTar = (ws.assets || []).reduce(function (s, x) { return s + Calc.calcAssetMetrics(x).upfrontNeeded; }, 0);
              const eCur = (ws.educationFund || []).reduce(function (s, x) { return s + Calc.calcEducationMetrics(x).currentSavings; }, 0);
              const eTar = (ws.educationFund || []).reduce(function (s, x) { return s + Calc.calcEducationMetrics(x).adjustedCost; }, 0);
              const wCur = (ws.worshipTravel || []).reduce(function (s, x) { return s + Calc.parseIDR(x.currentSavings); }, 0);
              const wTar = (ws.worshipTravel || []).reduce(function (s, x) { return s + Calc.parseIDR(x.estimatedCost); }, 0);

              const rows = [
                { route: 'family-goals', label: 'Family Goals', cur: gCur, tar: gTar },
                { route: 'financial-planner', label: 'Financial Planner', cur: fCur, tar: fTar },
                { route: 'house-vehicle', label: 'House & Vehicle (DP)', cur: aCur, tar: aTar },
                { route: 'education-fund', label: 'Education Fund', cur: eCur, tar: eTar },
                { route: 'worship-travel', label: 'Worship & Travel', cur: wCur, tar: wTar }
              ];
              return `<div class="list-stack">${rows.map(function (r) {
                const pct = Calc.calcProgress(r.cur, r.tar);
                return `
                  <button type="button" class="module-bar-row" data-nav="${r.route}">
                    <div style="display:flex; justify-content: space-between; align-items: center; gap: 6px 10px; flex-wrap: wrap;">
                      <span class="text-sm fw-600 text-brown">${e(r.label)}</span>
                      <span class="text-xs text-muted">${e(Calc.formatIDR(r.cur))} / <strong>${e(Calc.formatIDR(r.tar))}</strong> (${pct}%)</span>
                    </div>
                    ${Finmate.UI.renderProgressBar(pct)}
                  </button>
                `;
              }).join('')}</div>`;
            })()}
          </section>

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
                ? `<div class="timeline-list">
                    ${deadlines
                      .map(function (d) {
                        const nodeCls = d.progress >= 100 ? 'is-done' : (d.progress === null ? 'is-idle' : '');
                        return `
                          <div class="timeline-item">
                            <span class="timeline-node ${nodeCls}"></span>
                            <div style="display:flex; justify-content: space-between; align-items: flex-start; gap: 8px 10px; flex-wrap: wrap;">
                              <div style="flex: 1 1 160px; min-width: 0;">
                                <div class="list-row-title">${e(d.title)}</div>
                                <div class="list-row-sub">${e(d.category)} · Tenggat ${e(Finmate.Helpers.formatDateID(d.deadline))}</div>
                              </div>
                              ${
                                d.progress !== null
                                  ? `<span class="badge badge-terracotta">${d.progress}%</span>`
                                  : `<span class="badge badge-blue">Aktif</span>`
                              }
                            </div>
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
