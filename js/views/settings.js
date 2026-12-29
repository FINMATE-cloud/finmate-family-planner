/* ==========================================================================
   FINMATE – Settings View (Account, Couple Collaboration, Migration, Cloud)
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;

  let generatedInvite = null;

  function render(state) {
    const ws = state.workspace;
    const session = state.session;
    const fi = ws.familyIdentity || {};
    const isCloud = Finmate.Store.isCloudSession();
    const members = state.cloudMembers || [];
    const localCandidates = isCloud && Finmate.Cloud ? Finmate.Cloud.detectLocalWorkspaces() : [];
    const cfg = Finmate.SupabaseConfig ? Finmate.SupabaseConfig.getConfig() : { url: '', anonKey: '' };

    return `
      ${Finmate.UI.renderPageHeader(
        'Settings',
        'Pengaturan akun keluarga, kolaborasi pasangan (Cloud), migrasi data lokal, dan backup.'
      )}

      <div class="stack-col">
        <!-- Tema Tampilan (Light / Dark / Warm) -->
        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Tema Tampilan</h3>
              <p class="card-subtitle">Pilih nuansa warna yang paling nyaman untuk mata Anda. Tidak mengubah data keluarga.</p>
            </div>
          </div>
          <div class="theme-preview-grid" role="group" aria-label="Pilihan tema FINMATE">
            ${[
              { id: 'light', name: 'Light Mode', desc: 'Bersih, segar, dan tenang', swatches: ['#F5F6F2', '#FFFFFF', '#EAEDE5', '#485B4B'] },
              { id: 'dark', name: 'Dark Mode', desc: 'Nyaman untuk malam hari', swatches: ['#171D19', '#222B25', '#303B33', '#A7B69A'] },
              { id: 'warm', name: 'Warm Mode', desc: 'Hangat dan editorial', swatches: ['#F2EDE3', '#FBF8F1', '#E9E0D1', '#756142'] }
            ].map(function (t) {
              const active = Finmate.UI.getTheme() === t.id ? 'is-active' : '';
              return `
                <button type="button" class="theme-preview-card ${active}" data-set-theme="${t.id}">
                  <div class="theme-swatch-row">
                    ${t.swatches.map(function (c) { return `<span style="background:${c};"></span>`; }).join('')}
                  </div>
                  <div>
                    <div class="text-sm fw-700 text-brown">${t.name}</div>
                    <div class="text-xs text-muted">${t.desc}</div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        </section>

        <!-- Workspace & Account Summary -->
        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Akun &amp; Workspace Keluarga</h3>
              <p class="card-subtitle">Status sesi aktif dan akses keluarga.</p>
            </div>
            <span class="badge ${isCloud ? 'badge-success' : 'badge-olive'}">
              ${isCloud ? (Finmate.Store.isApiSession() ? 'FINMATE Cloud Workspace' : 'Cloud Workspace (RLS)') : (session.isDemo ? 'Mode Demo' : 'Mode Lokal')}
            </span>
          </div>

          <div class="form-grid">
            <div class="card-subtle">
              <div class="text-xs text-muted fw-600">NAMA KELUARGA</div>
              <div class="text-lg font-serif fw-600 text-brown" style="margin-top: 4px;">${e(fi.familyName || 'Keluarga Kami')}</div>
              <div class="text-xs text-muted" style="margin-top: 6px;">Email: ${e(session.email || '—')}</div>
            </div>
            <div class="card-subtle">
              <div class="text-xs text-muted fw-600">${isCloud ? 'STATUS SINKRONISASI' : 'KODE AKSES LOKAL'}</div>
              <div class="text-lg font-serif fw-600 text-brown" style="margin-top: 4px;">
                ${isCloud ? e(state.syncState.toUpperCase()) + ' (Rev #' + state.cloudRevision + ')' : e(ws.familyCode || '—')}
              </div>
              <div class="text-xs text-muted" style="margin-top: 6px;">
                ${isCloud && state.lastSyncedAt ? 'Terakhir sinkron: ' + e(Finmate.Helpers.formatRelativeTime(state.lastSyncedAt)) : 'Peran aktif: ' + (session.role === 'istri' ? 'Istri' : 'Suami')}
              </div>
            </div>
          </div>

          <div style="margin-top: var(--space-4); display:flex; gap: 10px; flex-wrap: wrap;">
            <button type="button" class="btn btn-secondary" data-nav="family-identity">Edit Family Identity</button>
            ${
              !isCloud
                ? `<button type="button" class="btn btn-secondary" id="settings-switch-role">
                     Ganti Peran Aktif (Saat ini: ${session.role === 'istri' ? 'Istri' : 'Suami'})
                   </button>`
                : `<button type="button" class="btn btn-secondary" id="settings-sync-now">Sinkronkan Sekarang</button>`
            }
          </div>
        </section>

        <!-- Couple Collaboration Card (Cloud Mode) -->
        ${
          isCloud
            ? `<section class="card">
                 <div class="card-header">
                   <div>
                     <h3 class="card-title">Kolaborasi Suami &amp; Istri</h3>
                     <p class="card-subtitle">Maksimal 1 akun Suami dan 1 akun Istri dalam satu Family Workspace.</p>
                   </div>
                   <span class="badge badge-olive">${members.length}/2 Anggota</span>
                 </div>

                 <div class="list-stack" style="margin-bottom: var(--space-4);">
                   ${members.map(function (m) {
                     return `
                       <div class="list-row">
                         <div>
                           <div class="list-row-title">${e(m.display_name || 'Anggota Keluarga')}</div>
                           <div class="list-row-sub">${m.username ? '@' + e(m.username) + ' · ' : ''}Bergabung: ${e(Finmate.Helpers.formatDateID(m.joined_at))}</div>
                         </div>
                         <span class="badge badge-olive">${m.role === 'wife' ? 'Istri (Wife)' : 'Suami (Husband)'}</span>
                       </div>
                     `;
                   }).join('')}
                 </div>

                 ${
                   members.length < 2
                     ? (Finmate.Store.isApiSession()
                         ? `<form id="api-invite-form" class="list-stack" novalidate>
                              <div class="form-group">
                                <label class="form-label" for="invite-spouse-email">Email Pasangan</label>
                                <div style="display:flex; gap: 8px; flex-wrap: wrap;">
                                  <input class="form-control" id="invite-spouse-email" name="spouseEmail" type="email" placeholder="pasangan@email.com" style="flex:1; min-width:200px;" required />
                                  <button type="submit" class="btn btn-primary">Buat Kode Undangan</button>
                                </div>
                              </div>
                            </form>`
                         : `<button type="button" class="btn btn-primary" id="btn-generate-invite">
                              Buat Kode Undangan Pasangan
                            </button>`) +
                       (generatedInvite
                         ? `<div class="notice notice-olive" style="margin-top: var(--space-3);">
                              <div>
                                <strong>Kode Undangan (${(generatedInvite.invitedRole || generatedInvite.invited_role) === 'wife' ? 'Istri' : 'Suami'}):</strong>
                                <span style="font-family: monospace; font-size: 1rem; font-weight: 700; margin-left: 6px;">${e(generatedInvite.inviteCode || generatedInvite.invite_code)}</span>
                                <div class="text-xs" style="margin-top: 4px;">Berlaku 7 hari (sekali pakai). Pasangan login dengan email yang diundang lalu masukkan kode ini.</div>
                              </div>
                            </div>`
                         : '')
                     : '<div class="notice notice-olive"><div>Suami dan Istri sudah terhubung dalam workspace ini.</div></div>'
                 }
               </section>`
            : ''
        }

        <!-- Local-to-Cloud Migration Card (shown in Cloud Mode when local workspaces exist) -->
        ${
          isCloud && localCandidates.length > 0
            ? `<section class="card">
                 <div class="card-header">
                   <div>
                     <h3 class="card-title">Migrasi Data Lokal ke Cloud</h3>
                     <p class="card-subtitle">Ditemukan ${localCandidates.length} workspace lokal di perangkat ini. Anda dapat memigrasikannya tanpa duplikasi.</p>
                   </div>
                   <span class="badge badge-warning">Siap Migrasi</span>
                 </div>
                 <div class="list-stack">
                   ${localCandidates.map(function (loc) {
                     return `
                       <div class="list-row">
                         <div>
                           <div class="list-row-title">${e(loc.familyName)}</div>
                           <div class="list-row-sub">${loc.goalsCount} Goals · ${loc.financeCount} Pos Keuangan · Total ${loc.itemCount} item</div>
                         </div>
                         <button type="button" class="btn btn-primary btn-sm" data-migrate-local="${e(loc.workspaceId)}">
                           Preview &amp; Migrasi
                         </button>
                       </div>
                     `;
                   }).join('')}
                 </div>
               </section>`
            : ''
        }

        <!-- Legacy Supabase Cloud Configuration (tidak dipakai pada mode FINMATE Cloud API) -->
        ${
          Finmate.Store.isApiSession()
            ? ''
            : `<section class="card">
                <div class="card-header">
                  <div>
                    <h3 class="card-title">Konfigurasi Cloud Lama (Supabase – Legacy)</h3>
                    <p class="card-subtitle">FINMATE saat ini menggunakan backend Express + Neon. Konfigurasi ini hanya cadangan kompatibilitas lama (RLS aktif).</p>
                  </div>
                </div>
                <form id="settings-sb-form" class="list-stack" novalidate>
                  <div class="form-grid">
                    <div class="form-group">
                      <label class="form-label" for="set-sb-url">Supabase URL</label>
                      <input class="form-control" id="set-sb-url" name="url" type="url" value="${e(cfg.url)}" placeholder="https://xxxx.supabase.co" />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="set-sb-key">Anon / Publishable Key</label>
                      <input class="form-control" id="set-sb-key" name="anonKey" type="text" value="${e(cfg.anonKey)}" placeholder="eyJ..." />
                    </div>
                  </div>
                  <div style="display:flex; gap: 8px; flex-wrap: wrap;">
                    <button type="submit" class="btn btn-secondary btn-sm">Simpan Konfigurasi Cloud</button>
                    ${cfg.url ? '<button type="button" class="btn btn-ghost btn-sm text-danger" id="btn-clear-sb">Putuskan Config</button>' : ''}
                  </div>
                </form>
              </section>`
        }

        <!-- Data Backup & Restore -->
        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Data Backup &amp; Restore (JSON)</h3>
              <p class="card-subtitle">Kelola cadangan JSON atau kunjungi Export Center untuk PDF &amp; Excel.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-nav="export-center">Buka Export Center</button>
          </div>
          <div style="display:flex; gap: 10px; flex-wrap: wrap; align-items: center;">
            <button type="button" class="btn btn-primary" id="btn-backup-json">
              ${Finmate.UI.icon('download', 15)} Unduh Backup JSON
            </button>
            <label class="btn btn-secondary" style="cursor:pointer;">
              Impor File Backup JSON
              <input type="file" id="input-restore-json" accept="application/json" style="display:none;" />
            </label>
          </div>
        </section>

        <!-- Logout -->
        <section class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Sesi Akun</h3>
              <p class="card-subtitle">Keluar dari workspace keluarga pada perangkat ini.</p>
            </div>
          </div>
          <button type="button" class="btn btn-danger" id="settings-logout">
            ${Finmate.UI.icon('logout', 15)} Logout dari Workspace
          </button>
        </section>
      </div>
    `;
  }

  function openMigrationConfirmModal(localEntry) {
    Finmate.UI.openModal({
      title: 'Konfirmasi Migrasi Data Lokal ke Cloud',
      bodyHtml: `
        <div class="list-stack">
          <p class="text-sm">Data dari workspace lokal <strong>${e(localEntry.familyName)}</strong> akan digabungkan ke workspace cloud aktif tanpa duplikasi (berdasarkan ID item).</p>
          <div class="card-subtle" style="padding: var(--space-3);">
            <div class="text-xs text-muted">Ringkasan data lokal: <strong>${localEntry.goalsCount} Goals</strong>, <strong>${localEntry.financeCount} Pos Keuangan</strong>, total <strong>${localEntry.itemCount} item</strong>.</div>
          </div>
          <div class="notice notice-olive">
            <div class="text-xs">Data lokal Anda tetap aman dan tidak akan dihapus apabila proses migrasi gagal.</div>
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="button" class="btn btn-primary" id="btn-confirm-migrate">Mulai Migrasi ke Cloud</button>
      `,
      onMount: function (modalRoot, close) {
        modalRoot.querySelector('#btn-confirm-migrate').addEventListener('click', async function () {
          const st = Finmate.Store.state;
          const res = await Finmate.Cloud.migrateLocalToCloud(
            localEntry.workspace,
            st.workspace.workspaceId,
            st.workspace,
            st.cloudRevision
          );
          if (!res.ok) {
            Finmate.Helpers.showToast(res.error || 'Migrasi gagal. Data lokal tetap utuh.', 'danger');
            return;
          }
          st.cloudRevision = res.revision;
          Finmate.Store.replaceWorkspace(res.workspace, `Memigrasikan data lokal (${localEntry.familyName}) ke cloud.`);
          close();
          Finmate.Helpers.showToast('Migrasi data lokal ke cloud berhasil!', 'success');
        });
      }
    });
  }

  function bindEvents(rootEl, rerender) {
    const switchBtn = rootEl.querySelector('#settings-switch-role');
    if (switchBtn) {
      switchBtn.addEventListener('click', function () {
        const nextRole = Finmate.Store.state.session.role === 'suami' ? 'istri' : 'suami';
        Finmate.Store.switchRole(nextRole);
        Finmate.Helpers.showToast('Peran aktif diubah ke ' + (nextRole === 'istri' ? 'Istri' : 'Suami') + '.', 'success');
      });
    }

    const syncNowBtn = rootEl.querySelector('#settings-sync-now');
    if (syncNowBtn) {
      syncNowBtn.addEventListener('click', async function () {
        const res = await Finmate.Store.flushCloudSync();
        if (res.ok) Finmate.Helpers.showToast('Workspace berhasil disinkronkan ke cloud.', 'success');
      });
    }

    const apiInviteForm = rootEl.querySelector('#api-invite-form');
    if (apiInviteForm) {
      apiInviteForm.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const fd = new FormData(apiInviteForm);
        const res = await Finmate.Api.createSpouseInvitation(fd.get('spouseEmail'));
        if (!res.ok) {
          Finmate.Helpers.showToast(res.error, 'danger');
          return;
        }
        generatedInvite = res.invitation;
        Finmate.Helpers.showToast('Kode undangan pasangan berhasil dibuat.', 'success');
        rerender();
      });
    }

    const genInviteBtn = rootEl.querySelector('#btn-generate-invite');
    if (genInviteBtn) {
      genInviteBtn.addEventListener('click', async function () {
        const res = await Finmate.Cloud.createSpouseInvitation(Finmate.Store.state.workspace.workspaceId);
        if (!res.ok) {
          Finmate.Helpers.showToast(res.error, 'danger');
          return;
        }
        generatedInvite = res.invitation;
        Finmate.Helpers.showToast('Kode undangan pasangan berhasil dibuat.', 'success');
        rerender();
      });
    }

    rootEl.querySelectorAll('[data-migrate-local]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const wsId = btn.getAttribute('data-migrate-local');
        const list = Finmate.Cloud.detectLocalWorkspaces();
        const found = list.find(function (x) { return x.workspaceId === wsId; });
        if (found) openMigrationConfirmModal(found);
      });
    });

    const sbForm = rootEl.querySelector('#settings-sb-form');
    if (sbForm) {
      sbForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        const fd = new FormData(sbForm);
        const res = Finmate.SupabaseConfig.saveConfig(fd.get('url'), fd.get('anonKey'));
        if (!res.ok) {
          Finmate.Helpers.showToast(res.error, 'danger');
          return;
        }
        Finmate.Cloud.resetClient();
        Finmate.Helpers.showToast('Konfigurasi Supabase disimpan. Logout lalu login Cloud untuk mulai sinkronisasi.', 'success');
        rerender();
      });
    }

    const clearSbBtn = rootEl.querySelector('#btn-clear-sb');
    if (clearSbBtn) {
      clearSbBtn.addEventListener('click', function () {
        Finmate.SupabaseConfig.clearConfig();
        Finmate.Cloud.resetClient();
        Finmate.Helpers.showToast('Konfigurasi Supabase dihapus.');
        rerender();
      });
    }

    const backupBtn = rootEl.querySelector('#btn-backup-json');
    if (backupBtn) {
      backupBtn.addEventListener('click', function () {
        const json = Finmate.Storage.exportWorkspaceJSON(Finmate.Store.state.workspace);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `finmate-backup-${Finmate.Helpers.todayISO()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        Finmate.Helpers.showToast('Backup JSON berhasil diunduh.', 'success');
      });
    }

    const restoreInput = rootEl.querySelector('#input-restore-json');
    if (restoreInput) {
      restoreInput.addEventListener('change', function () {
        const file = restoreInput.files && restoreInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () {
          const rawText = reader.result;
          const check = Finmate.Storage.validateBackupJSON(rawText);
          if (!check.ok) {
            Finmate.Helpers.showToast(check.error, 'danger');
            restoreInput.value = '';
            return;
          }
          Finmate.UI.openModal({
            title: 'Konfirmasi Pulihkan Backup',
            bodyHtml: `<p class="text-sm">Data workspace aktif akan diganti dengan backup <strong>${e(check.meta.familyName)}</strong> (${check.meta.goalsCount} Goals, ${check.meta.financeCount} Pos Keuangan). Lanjutkan?</p>`,
            footerHtml: `
              <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
              <button type="button" class="btn btn-primary" id="btn-settings-confirm-restore">Ya, Pulihkan</button>
            `,
            onMount: function (modalRoot, close) {
              modalRoot.querySelector('#btn-settings-confirm-restore').addEventListener('click', function () {
                const res = Finmate.Storage.importWorkspaceJSON(rawText, Finmate.Store.state.workspace.workspaceId);
                if (!res.ok) {
                  Finmate.Helpers.showToast(res.error, 'danger');
                  close();
                  return;
                }
                Finmate.Store.replaceWorkspace(res.workspace, 'Memulihkan data keluarga dari file backup JSON.');
                close();
                Finmate.Helpers.showToast('Data keluarga berhasil dipulihkan.', 'success');
              });
            }
          });
          restoreInput.value = '';
        };
        reader.readAsText(file);
      });
    }

    const logoutBtn = rootEl.querySelector('#settings-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        Finmate.Store.logout();
        Finmate.Helpers.showToast('Anda telah keluar.');
      });
    }
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.Settings = {
    render,
    bindEvents
  };
})(window);
