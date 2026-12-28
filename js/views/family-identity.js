/* ==========================================================================
   FINMATE – Family Identity View (Phase 1)
   Husband & Wife Profile, Children, Family Values, Vision, Mission, Start Date
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;

  const SUGGESTED_VALUES = [
    'Amanah',
    'Transparansi',
    'Syukur',
    'Harmonis',
    'Disiplin Finansial',
    'Bertumbuh Bersama',
    'Peduli Sesama'
  ];

  function render(state) {
    const fi = state.workspace.familyIdentity || {};
    const husband = fi.husband || {};
    const wife = fi.wife || {};
    const children = Array.isArray(fi.children) ? fi.children : [];
    const values = Array.isArray(fi.values) ? fi.values : [];

    return `
      ${Finmate.UI.renderPageHeader(
        'Family Identity',
        'Fondasi identitas, anggota keluarga, nilai hidup, visi, dan misi bersama.',
        `<button type="submit" form="family-identity-form" class="btn btn-primary">
           Simpan Perubahan
         </button>`
      )}

      <form id="family-identity-form" class="stack-col" novalidate>
        <!-- General Family Info -->
        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Identitas Utama Keluarga</h3>
              <p class="card-subtitle">Nama keluarga dan tanggal dimulainya perencanaan bersama.</p>
            </div>
            <span class="badge">Kode: ${e(state.workspace.familyCode || '—')}</span>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="fi-family-name">Nama Keluarga</label>
              <input class="form-control" id="fi-family-name" name="familyName" type="text"
                value="${e(fi.familyName || '')}" placeholder="Contoh: Keluarga Pratama" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="fi-start-date">Tanggal Mulai Perencanaan</label>
              <input class="form-control" id="fi-start-date" name="planningStartDate" type="date"
                value="${e(fi.planningStartDate || '')}" />
            </div>
          </div>
        </section>

        <!-- Husband & Wife Profiles -->
        <div class="form-grid">
          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Profil Suami</h3>
                <p class="card-subtitle">Data singkat kepala keluarga.</p>
              </div>
              <span class="badge badge-olive">Suami</span>
            </div>
            <div class="list-stack">
              <div class="form-group">
                <label class="form-label" for="fi-h-name">Nama Lengkap</label>
                <input class="form-control" id="fi-h-name" name="husbandName" type="text"
                  value="${e(husband.name || '')}" placeholder="Nama suami" />
              </div>
              <div class="form-group">
                <label class="form-label" for="fi-h-birth">Tanggal Lahir</label>
                <input class="form-control" id="fi-h-birth" name="husbandBirth" type="date"
                  value="${e(husband.birthDate || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="fi-h-job">Pekerjaan / Peran</label>
                <input class="form-control" id="fi-h-job" name="husbandJob" type="text"
                  value="${e(husband.occupation || '')}" placeholder="Contoh: Karyawan / Pengusaha" />
              </div>
              <div class="form-group">
                <label class="form-label" for="fi-h-contact">Email / Kontak</label>
                <input class="form-control" id="fi-h-contact" name="husbandContact" type="text"
                  value="${e(husband.contact || '')}" placeholder="Opsional" />
              </div>
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Profil Istri</h3>
                <p class="card-subtitle">Data singkat pasangan.</p>
              </div>
              <span class="badge badge-olive">Istri</span>
            </div>
            <div class="list-stack">
              <div class="form-group">
                <label class="form-label" for="fi-w-name">Nama Lengkap</label>
                <input class="form-control" id="fi-w-name" name="wifeName" type="text"
                  value="${e(wife.name || '')}" placeholder="Nama istri" />
              </div>
              <div class="form-group">
                <label class="form-label" for="fi-w-birth">Tanggal Lahir</label>
                <input class="form-control" id="fi-w-birth" name="wifeBirth" type="date"
                  value="${e(wife.birthDate || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="fi-w-job">Pekerjaan / Peran</label>
                <input class="form-control" id="fi-w-job" name="wifeJob" type="text"
                  value="${e(wife.occupation || '')}" placeholder="Contoh: Ibu Rumah Tangga / Desainer" />
              </div>
              <div class="form-group">
                <label class="form-label" for="fi-w-contact">Email / Kontak</label>
                <input class="form-control" id="fi-w-contact" name="wifeContact" type="text"
                  value="${e(wife.contact || '')}" placeholder="Opsional" />
              </div>
            </div>
          </section>
        </div>

        <!-- Children Section -->
        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Data Anak</h3>
              <p class="card-subtitle">Opsional — tambahkan buah hati untuk terhubung dengan perencanaan pendidikan.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-add-child">
              ${Finmate.UI.icon('plus', 15)} Tambah Anak
            </button>
          </div>

          ${
            children.length > 0
              ? `<div class="list-stack">
                  ${children
                    .map(function (c) {
                      const age = Finmate.Helpers.getAgeLabel(c.birthDate);
                      return `
                        <div class="child-card">
                          <div>
                            <div class="list-row-title">${e(c.name)}</div>
                            <div class="list-row-sub">
                              ${c.birthDate ? e(Finmate.Helpers.formatDateID(c.birthDate)) : 'Tanggal lahir belum diisi'}
                              ${age ? ' (' + e(age) + ')' : ''}
                              ${c.educationLevel ? ' · ' + e(c.educationLevel) : ''}
                            </div>
                          </div>
                          <div style="display:flex; gap: 6px;">
                            <button type="button" class="btn btn-ghost btn-sm" data-edit-child="${e(c.id)}">
                              Edit
                            </button>
                            <button type="button" class="btn btn-danger btn-sm" data-delete-child="${e(c.id)}">
                              Hapus
                            </button>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>`
              : Finmate.UI.renderEmptyState({
                  icon: 'users',
                  title: 'Belum ada data anak',
                  description: 'Tidak wajib diisi jika belum memiliki anak. Anda bisa menambahkan kapan saja.'
                })
          }
        </section>

        <!-- Family Values -->
        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Nilai-Nilai Keluarga (Family Values)</h3>
              <p class="card-subtitle">Prinsip utama yang menjadi pegangan dalam mengambil keputusan bersama.</p>
            </div>
          </div>

          <div style="display:flex; gap: 8px; margin-bottom: var(--space-4);">
            <input class="form-control" id="fi-value-input" type="text" placeholder="Ketik nilai keluarga, misal: Kejujuran..." />
            <button type="button" class="btn btn-secondary" id="btn-add-value">Tambah</button>
          </div>

          <div class="chip-list" style="margin-bottom: var(--space-4);">
            ${
              values.length > 0
                ? values
                    .map(function (v, idx) {
                      return `
                        <span class="chip">
                          <span>${e(v)}</span>
                          <button type="button" class="chip-remove" data-remove-value="${idx}" aria-label="Hapus ${e(v)}">×</button>
                        </span>
                      `;
                    })
                    .join('')
                : '<span class="text-sm text-muted">Belum ada nilai keluarga yang dipilih.</span>'
            }
          </div>

          <div class="text-xs text-muted" style="margin-bottom: 8px;">Rekomendasi cepat (klik untuk menambahkan):</div>
          <div class="chip-list">
            ${SUGGESTED_VALUES.filter(function (sv) { return !values.includes(sv); })
              .map(function (sv) {
                return `<button type="button" class="btn btn-ghost btn-sm" style="border: 1px solid var(--color-border);" data-suggest-value="${e(sv)}">+ ${e(sv)}</button>`;
              })
              .join('')}
          </div>
        </section>

        <!-- Vision & Mission -->
        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Visi &amp; Misi Keluarga</h3>
              <p class="card-subtitle">Arah jangka panjang dan kebiasaan utama yang ingin dibangun bersama.</p>
            </div>
          </div>

          <div class="list-stack">
            <div class="form-group">
              <label class="form-label" for="fi-vision">Visi Keluarga (Family Vision)</label>
              <textarea class="form-control" id="fi-vision" name="vision"
                placeholder="Gambaran masa depan keluarga yang ingin Anda berdua wujudkan...">${e(fi.vision || '')}</textarea>
            </div>
            <div class="form-group">
              <label class="form-label" for="fi-mission">Misi Keluarga (Family Mission)</label>
              <textarea class="form-control" id="fi-mission" name="mission"
                placeholder="Langkah dan komitmen nyata sehari-hari untuk mencapai visi keluarga...">${e(fi.mission || '')}</textarea>
            </div>
          </div>

          <div style="margin-top: var(--space-5); display:flex; justify-content: flex-end;">
            <button type="submit" class="btn btn-primary btn-lg">Simpan Identitas Keluarga</button>
          </div>
        </section>
      </form>
    `;
  }

  function openChildModal(existingChild) {
    const isEdit = Boolean(existingChild);
    const c = existingChild || { name: '', birthDate: '', educationLevel: '' };

    Finmate.UI.openModal({
      title: isEdit ? 'Edit Data Anak' : 'Tambah Data Anak',
      bodyHtml: `
        <form id="child-modal-form" class="list-stack" novalidate>
          <div class="form-group">
            <label class="form-label" for="child-name">Nama Anak</label>
            <input class="form-control" id="child-name" name="name" type="text" value="${e(c.name)}" placeholder="Nama lengkap anak" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="child-birth">Tanggal Lahir</label>
            <input class="form-control" id="child-birth" name="birthDate" type="date" value="${e(c.birthDate)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="child-edu">Jenjang Pendidikan Saat Ini</label>
            <select class="form-control" id="child-edu" name="educationLevel">
              ${['Belum Sekolah', 'PAUD / TK', 'SD', 'SMP', 'SMA / SMK', 'Kuliah']
                .map(function (lvl) {
                  const sel = c.educationLevel === lvl ? 'selected' : '';
                  return `<option value="${e(lvl)}" ${sel}>${e(lvl)}</option>`;
                })
                .join('')}
            </select>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="child-modal-form" class="btn btn-primary">${isEdit ? 'Simpan' : 'Tambahkan'}</button>
      `,
      onMount: function (modalRoot, close) {
        const form = modalRoot.querySelector('#child-modal-form');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const fd = new FormData(form);
          const name = String(fd.get('name') || '').trim();
          if (!name) {
            Finmate.Helpers.showToast('Nama anak wajib diisi.', 'danger');
            return;
          }
          const payload = {
            id: isEdit ? c.id : Finmate.Helpers.generateId('child'),
            name,
            birthDate: String(fd.get('birthDate') || ''),
            educationLevel: String(fd.get('educationLevel') || '')
          };

          Finmate.Store.updateWorkspace(function (ws) {
            ws.familyIdentity.children = ws.familyIdentity.children || [];
            if (isEdit) {
              ws.familyIdentity.children = ws.familyIdentity.children.map(function (item) {
                return item.id === c.id ? payload : item;
              });
            } else {
              ws.familyIdentity.children.push(payload);
            }
          }, isEdit ? `Memperbarui data anak (${name}).` : `Menambahkan data anak (${name}).`);

          close();
          Finmate.Helpers.showToast('Data anak berhasil disimpan.', 'success');
        });
      }
    });
  }

  function syncFormFieldsToWorkspace(form, ws) {
    if (!form || !ws || !ws.familyIdentity) return;
    const fd = new FormData(form);
    const fi = ws.familyIdentity;
    const familyName = String(fd.get('familyName') || '').trim();
    if (familyName) fi.familyName = familyName;
    fi.planningStartDate = String(fd.get('planningStartDate') || '');
    fi.husband = {
      name: String(fd.get('husbandName') || '').trim(),
      birthDate: String(fd.get('husbandBirth') || ''),
      occupation: String(fd.get('husbandJob') || '').trim(),
      contact: String(fd.get('husbandContact') || '').trim()
    };
    fi.wife = {
      name: String(fd.get('wifeName') || '').trim(),
      birthDate: String(fd.get('wifeBirth') || ''),
      occupation: String(fd.get('wifeJob') || '').trim(),
      contact: String(fd.get('wifeContact') || '').trim()
    };
    fi.vision = String(fd.get('vision') || '').trim();
    fi.mission = String(fd.get('mission') || '').trim();
  }

  function bindEvents(rootEl) {
    const form = rootEl.querySelector('#family-identity-form');
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        const fd = new FormData(form);
        const familyName = String(fd.get('familyName') || '').trim();
        if (!familyName) {
          Finmate.Helpers.showToast('Nama keluarga tidak boleh kosong.', 'danger');
          return;
        }

        Finmate.Store.updateWorkspace(function (ws) {
          syncFormFieldsToWorkspace(form, ws);
        }, 'Memperbarui profil, visi, dan misi keluarga.');

        Finmate.Helpers.showToast('Identitas keluarga berhasil disimpan.', 'success');
      });
    }

    const addChildBtn = rootEl.querySelector('#btn-add-child');
    if (addChildBtn) {
      addChildBtn.addEventListener('click', function () {
        if (form) syncFormFieldsToWorkspace(form, Finmate.Store.state.workspace);
        openChildModal(null);
      });
    }

    rootEl.querySelectorAll('[data-edit-child]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (form) syncFormFieldsToWorkspace(form, Finmate.Store.state.workspace);
        const id = btn.getAttribute('data-edit-child');
        const list = Finmate.Store.state.workspace.familyIdentity.children || [];
        const found = list.find(function (c) { return c.id === id; });
        if (found) openChildModal(found);
      });
    });

    rootEl.querySelectorAll('[data-delete-child]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-delete-child');
        Finmate.Store.updateWorkspace(function (ws) {
          syncFormFieldsToWorkspace(form, ws);
          ws.familyIdentity.children = (ws.familyIdentity.children || []).filter(function (c) {
            return c.id !== id;
          });
        }, 'Menghapus satu data anak.');
        Finmate.Helpers.showToast('Data anak dihapus.');
      });
    });

    const addValue = function (rawVal) {
      const val = String(rawVal || '').trim();
      if (!val) return;
      Finmate.Store.updateWorkspace(function (ws) {
        syncFormFieldsToWorkspace(form, ws);
        ws.familyIdentity.values = ws.familyIdentity.values || [];
        if (!ws.familyIdentity.values.includes(val)) {
          ws.familyIdentity.values.push(val);
        }
      }, `Menambahkan nilai keluarga: ${val}.`);
    };

    const addValueBtn = rootEl.querySelector('#btn-add-value');
    const valueInput = rootEl.querySelector('#fi-value-input');
    if (addValueBtn && valueInput) {
      addValueBtn.addEventListener('click', function () {
        addValue(valueInput.value);
      });
      valueInput.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          addValue(valueInput.value);
        }
      });
    }

    rootEl.querySelectorAll('[data-suggest-value]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        addValue(btn.getAttribute('data-suggest-value'));
      });
    });

    rootEl.querySelectorAll('[data-remove-value]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = Number(btn.getAttribute('data-remove-value'));
        Finmate.Store.updateWorkspace(function (ws) {
          syncFormFieldsToWorkspace(form, ws);
          ws.familyIdentity.values = (ws.familyIdentity.values || []).filter(function (_, i) {
            return i !== idx;
          });
        }, 'Memperbarui daftar nilai keluarga.');
      });
    });
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.FamilyIdentity = {
    render,
    bindEvents
  };
})(window);
