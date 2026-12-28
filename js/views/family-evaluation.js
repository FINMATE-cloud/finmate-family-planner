/* ==========================================================================
   FINMATE – Family Evaluation & Reflection View (Phase 4)
   Flexible periods, 8 reflection questions, Gratitude, Appreciation & History
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;

  const PERIOD_TYPES = ['Bulanan', 'Setiap 3 Bulan', 'Setiap 6 Bulan', 'Custom'];

  const QUESTIONS = [
    { key: 'biggestAchievement', label: 'Apa pencapaian terbesar keluarga?', placeholder: 'Contoh: Berhasil konsisten menabung dana darurat 3 bulan berturut-turut.' },
    { key: 'achievedTargets', label: 'Target apa yang sudah tercapai?', placeholder: 'Contoh: Cicilan elektronik lunas dan liburan singkat terwujud.' },
    { key: 'unachievedTargets', label: 'Apa yang belum tercapai?', placeholder: 'Contoh: Target investasi bulanan masih kurang Rp 500.000.' },
    { key: 'biggestChallenge', label: 'Apa tantangan terbesar?', placeholder: 'Contoh: Pengeluaran tak terduga saat anak sakit.' },
    { key: 'financialCondition', label: 'Bagaimana kondisi keuangan keluarga?', placeholder: 'Contoh: Arus kas stabil, pengeluaran makan di luar perlu dikurangi.' },
    { key: 'priorityChanged', label: 'Apakah prioritas berubah?', placeholder: 'Contoh: Tetap fokus dana darurat dan DP rumah.' },
    { key: 'improvements', label: 'Apa yang ingin diperbaiki?', placeholder: 'Contoh: Lebih rutin diskusi keuangan tiap awal bulan.' },
    { key: 'nextPeriodTargets', label: 'Apa target periode berikutnya?', placeholder: 'Contoh: Tambah dana pendidikan anak dan jadwal quality time rutin.' }
  ];

  let filterPeriod = 'Semua';

  function render(state) {
    const list = Array.isArray(state.workspace.evaluations) ? state.workspace.evaluations : [];
    const filtered = filterPeriod === 'Semua'
      ? list
      : list.filter(function (ev) { return ev.periodType === filterPeriod; });

    const latest = list[0];

    return `
      ${Finmate.UI.renderPageHeader(
        'Family Evaluation',
        'Sesi refleksi berkala bersama pasangan untuk merayakan pencapaian, bersyukur, dan menyelaraskan langkah berikutnya.',
        `<button type="button" class="btn btn-primary" id="btn-add-eval">
           ${Finmate.UI.icon('plus', 15)} Tulis Evaluasi Baru
         </button>`
      )}

      <section class="kpi-grid" style="margin-bottom: var(--space-6);">
        ${Finmate.UI.renderKpiCard({
          label: 'Total Evaluasi',
          value: String(list.length),
          meta: 'Riwayat refleksi tersimpan',
          icon: 'clipboard'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Evaluasi Terakhir',
          value: latest ? latest.periodLabel : '—',
          meta: latest ? Finmate.Helpers.formatDateID(latest.evaluationDate) : 'Belum ada evaluasi',
          icon: 'calendar'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Evaluasi Bulanan',
          value: String(list.filter(function (x) { return x.periodType === 'Bulanan'; }).length),
          meta: 'Review rutin bulanan',
          icon: 'check'
        })}
        ${Finmate.UI.renderKpiCard({
          label: '3 & 6 Bulanan / Custom',
          value: String(list.filter(function (x) { return x.periodType !== 'Bulanan'; }).length),
          meta: 'Refleksi jangka menengah',
          icon: 'sparkles'
        })}
      </section>

      <div class="filter-bar">
        <div class="tab-pills">
          <button type="button" class="tab-pill ${filterPeriod === 'Semua' ? 'is-active' : ''}" data-eval-period="Semua">
            Semua (${list.length})
          </button>
          ${PERIOD_TYPES.map(function (pt) {
            const count = list.filter(function (x) { return x.periodType === pt; }).length;
            const active = filterPeriod === pt ? 'is-active' : '';
            return `<button type="button" class="tab-pill ${active}" data-eval-period="${e(pt)}">${e(pt)}${count > 0 ? ' (' + count + ')' : ''}</button>`;
          }).join('')}
        </div>
      </div>

      ${
        filtered.length > 0
          ? `<div class="list-stack">
              ${filtered.map(renderEvalCard).join('')}
            </div>`
          : `<div class="card">
              ${Finmate.UI.renderEmptyState({
                icon: 'clipboard',
                title: list.length === 0 ? 'Belum ada catatan evaluasi keluarga' : `Belum ada evaluasi untuk periode ${filterPeriod}`,
                description: 'Luangkan 15 menit bersama pasangan setiap akhir bulan atau kuartal untuk mengevaluasi pencapaian dan menulis catatan syukur.',
                actionHtml: '<button type="button" class="btn btn-primary" id="btn-add-eval-empty">Mulai Evaluasi Pertama</button>'
              })}
            </div>`
      }
    `;
  }

  function renderEvalCard(ev) {
    const filledQA = QUESTIONS.filter(function (q) { return ev[q.key] && String(ev[q.key]).trim(); });

    return `
      <article class="card">
        <div class="card-header" style="margin-bottom: var(--space-4);">
          <div>
            <div style="display:flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px;">
              <span class="badge badge-olive">${e(ev.periodType || 'Bulanan')}</span>
              <span class="badge">${e(Finmate.Helpers.formatDateID(ev.evaluationDate))}</span>
            </div>
            <h3 class="card-title">${e(ev.periodLabel || 'Evaluasi Keluarga')}</h3>
          </div>
          <div style="display:flex; gap: 6px;">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-eval="${e(ev.id)}">Edit</button>
            <button type="button" class="btn btn-danger btn-sm" data-delete-eval="${e(ev.id)}">Hapus</button>
          </div>
        </div>

        ${
          filledQA.length > 0
            ? `<div class="eval-qa-grid" style="margin-bottom: var(--space-4);">
                ${filledQA.map(function (q) {
                  return `
                    <div class="eval-qa-box">
                      <div class="text-xs fw-700 text-brown" style="margin-bottom: 4px;">${e(q.label)}</div>
                      <div class="text-sm">${e(ev[q.key])}</div>
                    </div>
                  `;
                }).join('')}
              </div>`
            : ''
        }

        <div class="eval-qa-grid">
          ${ev.gratitudeJournal ? `
            <div class="eval-qa-box" style="background: var(--color-olive-soft); border-color: #D2DEC8;">
              <div class="text-xs fw-700 text-olive" style="margin-bottom: 4px;">Family Gratitude Journal</div>
              <div class="text-sm">${e(ev.gratitudeJournal)}</div>
            </div>` : ''}
          ${ev.appreciationNotes ? `
            <div class="eval-qa-box" style="background: var(--color-beige-soft);">
              <div class="text-xs fw-700 text-brown" style="margin-bottom: 4px;">Appreciation Notes untuk Pasangan</div>
              <div class="text-sm">${e(ev.appreciationNotes)}</div>
            </div>` : ''}
          ${ev.lessonsLearned ? `
            <div class="eval-qa-box">
              <div class="text-xs fw-700 text-brown" style="margin-bottom: 4px;">Lessons Learned</div>
              <div class="text-sm">${e(ev.lessonsLearned)}</div>
            </div>` : ''}
          ${ev.nextPeriodPlanning ? `
            <div class="eval-qa-box">
              <div class="text-xs fw-700 text-brown" style="margin-bottom: 4px;">Next Period Planning</div>
              <div class="text-sm">${e(ev.nextPeriodPlanning)}</div>
            </div>` : ''}
        </div>
      </article>
    `;
  }

  function openEvalModal(existing) {
    const isEdit = Boolean(existing);
    const ev = existing || {
      periodType: filterPeriod !== 'Semua' ? filterPeriod : 'Bulanan',
      periodLabel: '',
      evaluationDate: Finmate.Helpers.todayISO(),
      biggestAchievement: '',
      achievedTargets: '',
      unachievedTargets: '',
      biggestChallenge: '',
      financialCondition: '',
      priorityChanged: '',
      improvements: '',
      nextPeriodTargets: '',
      gratitudeJournal: '',
      appreciationNotes: '',
      lessonsLearned: '',
      nextPeriodPlanning: ''
    };

    Finmate.UI.openModal({
      title: isEdit ? 'Edit Evaluasi Keluarga' : 'Tulis Evaluasi Keluarga',
      bodyHtml: `
        <form id="eval-form" class="list-stack" novalidate>
          <p class="text-xs text-muted">Tidak wajib mengisi semua kolom — isi bagian yang paling relevan untuk periode ini.</p>

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label" for="ev-type">Periode</label>
              <select class="form-control" id="ev-type" name="periodType">
                ${PERIOD_TYPES.map(function (pt) {
                  return `<option value="${e(pt)}" ${ev.periodType === pt ? 'selected' : ''}>${e(pt)}</option>`;
                }).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="ev-label">Nama Periode</label>
              <input class="form-control" id="ev-label" name="periodLabel" type="text" value="${e(ev.periodLabel)}" placeholder="Contoh: Desember 2026 / Q4" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="ev-date">Tanggal</label>
              <input class="form-control" id="ev-date" name="evaluationDate" type="date" value="${e(ev.evaluationDate || '')}" />
            </div>
          </div>

          <div class="divider" style="margin: var(--space-2) 0;"></div>

          ${QUESTIONS.map(function (q) {
            return `
              <div class="form-group">
                <label class="form-label" for="ev-${q.key}">${e(q.label)}</label>
                <textarea class="form-control" id="ev-${q.key}" name="${q.key}" style="min-height: 62px;" placeholder="${e(q.placeholder)}">${e(ev[q.key] || '')}</textarea>
              </div>
            `;
          }).join('')}

          <div class="divider" style="margin: var(--space-2) 0;"></div>

          <div class="form-group">
            <label class="form-label" for="ev-gratitude">Family Gratitude Journal</label>
            <textarea class="form-control" id="ev-gratitude" name="gratitudeJournal" style="min-height: 68px;" placeholder="Hal-hal yang paling disyukuri keluarga pada periode ini...">${e(ev.gratitudeJournal || '')}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="ev-appreciation">Appreciation Notes untuk Pasangan</label>
            <textarea class="form-control" id="ev-appreciation" name="appreciationNotes" style="min-height: 68px;" placeholder="Ucapan terima kasih dan apresiasi hangat untuk suami/istri...">${e(ev.appreciationNotes || '')}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="ev-lessons">Lessons Learned</label>
            <textarea class="form-control" id="ev-lessons" name="lessonsLearned" style="min-height: 62px;" placeholder="Pelajaran penting yang dipetik bersama...">${e(ev.lessonsLearned || '')}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="ev-next">Next Period Planning</label>
            <textarea class="form-control" id="ev-next" name="nextPeriodPlanning" style="min-height: 62px;" placeholder="Rencana fokus utama periode selanjutnya...">${e(ev.nextPeriodPlanning || '')}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="eval-form" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Simpan Evaluasi'}</button>
      `,
      onMount: function (modalRoot, close) {
        const form = modalRoot.querySelector('#eval-form');
        form.addEventListener('submit', function (event) {
          event.preventDefault();
          const fd = new FormData(form);
          const periodLabel = String(fd.get('periodLabel') || '').trim();
          if (!periodLabel) {
            Finmate.Helpers.showToast('Nama periode evaluasi wajib diisi (misal: Desember 2026).', 'danger');
            return;
          }

          const payload = {
            id: isEdit ? ev.id : Finmate.Helpers.generateId('eval'),
            periodType: String(fd.get('periodType') || 'Bulanan'),
            periodLabel,
            evaluationDate: String(fd.get('evaluationDate') || Finmate.Helpers.todayISO()),
            gratitudeJournal: String(fd.get('gratitudeJournal') || '').trim(),
            appreciationNotes: String(fd.get('appreciationNotes') || '').trim(),
            lessonsLearned: String(fd.get('lessonsLearned') || '').trim(),
            nextPeriodPlanning: String(fd.get('nextPeriodPlanning') || '').trim()
          };

          QUESTIONS.forEach(function (q) {
            payload[q.key] = String(fd.get(q.key) || '').trim();
          });

          Finmate.Store.updateWorkspace(function (ws) {
            ws.evaluations = ws.evaluations || [];
            if (isEdit) {
              ws.evaluations = ws.evaluations.map(function (x) { return x.id === ev.id ? payload : x; });
            } else {
              ws.evaluations.unshift(payload);
            }
          }, isEdit ? `Memperbarui evaluasi keluarga (${periodLabel}).` : `Menyimpan evaluasi keluarga (${periodLabel}).`);

          close();
          Finmate.Helpers.showToast('Evaluasi keluarga berhasil disimpan.', 'success');
        });
      }
    });
  }

  function confirmDelete(evItem) {
    Finmate.UI.openModal({
      title: 'Hapus Evaluasi',
      bodyHtml: `<p class="text-sm">Yakin ingin menghapus catatan evaluasi <strong>${e(evItem.periodLabel)}</strong>?</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="button" class="btn btn-danger" id="btn-confirm-del-eval">Ya, Hapus</button>
      `,
      onMount: function (modalRoot, close) {
        modalRoot.querySelector('#btn-confirm-del-eval').addEventListener('click', function () {
          Finmate.Store.updateWorkspace(function (ws) {
            ws.evaluations = (ws.evaluations || []).filter(function (x) { return x.id !== evItem.id; });
          }, `Menghapus evaluasi keluarga (${evItem.periodLabel}).`);
          close();
          Finmate.Helpers.showToast('Catatan evaluasi dihapus.');
        });
      }
    });
  }

  function bindEvents(rootEl, rerender) {
    const addBtn = rootEl.querySelector('#btn-add-eval');
    if (addBtn) addBtn.addEventListener('click', function () { openEvalModal(null); });

    const emptyAdd = rootEl.querySelector('#btn-add-eval-empty');
    if (emptyAdd) emptyAdd.addEventListener('click', function () { openEvalModal(null); });

    rootEl.querySelectorAll('[data-eval-period]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filterPeriod = btn.getAttribute('data-eval-period');
        rerender();
      });
    });

    rootEl.querySelectorAll('[data-edit-eval]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-edit-eval');
        const found = (Finmate.Store.state.workspace.evaluations || []).find(function (x) { return x.id === id; });
        if (found) openEvalModal(found);
      });
    });

    rootEl.querySelectorAll('[data-delete-eval]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-delete-eval');
        const found = (Finmate.Store.state.workspace.evaluations || []).find(function (x) { return x.id === id; });
        if (found) confirmDelete(found);
      });
    });
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.FamilyEvaluation = {
    PERIOD_TYPES,
    QUESTIONS,
    render,
    bindEvents
  };
})(window);
