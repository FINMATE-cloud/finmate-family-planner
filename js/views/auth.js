/* ==========================================================================
   FINMATE – Authentication & Family Registration (Username + Password)
   1 Lifetime License = 1 Family = 2 Accounts (Husband & Wife) = 1 Workspace
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;

  let activeTab = 'login';     // login | register
  let authMode = 'auto';       // auto | cloud | local
  let showConfig = false;
  let showResetForm = false;
  let busy = false;
  let errorMsg = '';
  let infoMsg = '';

  function isApiActive() {
    const ready = Finmate.Api && Finmate.Api.isConfigured();
    if (authMode === 'local') return false;
    return ready;
  }

  function isCloudActive() {
    if (isApiActive()) return true;
    const ready = Finmate.Cloud && Finmate.Cloud.isReady();
    if (authMode === 'local') return false;
    if (authMode === 'cloud') return ready;
    return ready;
  }

  function render() {
    const cloudUser = Finmate.Store.state.cloudUser;
    const useCloud = isCloudActive();

    return `
      <div class="auth-page">
        <section class="auth-showcase">
          <div class="brand-mark">
            ${Finmate.UI.renderLogo(46)}
            <div>
              <div class="brand-name" style="color: #FFFDF9; font-size: 1.32rem;">FINMATE</div>
              <div class="brand-tagline" style="color: #EDE2D0; font-size: 0.76rem;">Family Goal Planner <span style="color: #E5C68E; font-weight: 600;">by @aleriska</span></div>
            </div>
          </div>

          <div class="auth-showcase-content">
            <h1>Satu Arah.<br/>Satu Impian Keluarga.</h1>
            <p class="auth-showcase-sub">
              Rencanakan keuangan, aset, pendidikan anak, dan ibadah bersama pasangan dalam satu ruang yang tenang dan terarah.
            </p>

            <div class="auth-feature-pills">
              <span class="auth-feature-pill">1 Lisensi untuk Suami &amp; Istri</span>
              <span class="auth-feature-pill">Login Username &amp; Password</span>
              <span class="auth-feature-pill">PDF A4 &amp; Excel 10 Sheet</span>
            </div>

            <div class="auth-status-bar">
              <span class="auth-status-dot"></span>
              <span>${useCloud ? 'FINMATE Cloud Aktif' : 'Mode Lokal (Offline Ready)'}</span>
            </div>
          </div>
        </section>

        <section class="auth-panel">
          <div class="auth-card" style="max-width: 500px;">
            ${cloudUser ? renderCloudPending(cloudUser) : renderAuthMain(useCloud)}
          </div>
        </section>
      </div>
    `;
  }

  function renderCloudPending(user) {
    const license = Finmate.Store.state.cloudLicense;
    const statusLabel = license ? String(license.status).toUpperCase() : 'PENDING';
    const identity = user.username || user.email || user.displayName || 'Akun Anda';

    return `
      <span class="badge badge-warning" style="margin-bottom: 10px;">Status Lisensi: ${e(statusLabel)}</span>
      <h2 style="font-size: var(--text-xl); margin-bottom: 6px;">Menunggu Persetujuan Admin</h2>
      <p class="text-sm text-muted" style="margin-bottom: 1rem;">
        Akun <strong>${e(identity)}</strong> sudah terdaftar${license && license.licenseKey ? ` dengan lisensi keluarga <code>${e(license.licenseKey)}</code>` : ''}.
        Setelah admin menyetujui lisensi keluarga Anda, akun suami dan istri langsung dapat mengakses dashboard.
      </p>
      <div class="notice notice-olive" style="margin-bottom: 1rem;">
        <div class="text-xs">Approval hanya dilakukan satu kali per keluarga. Tidak perlu verifikasi email.</div>
      </div>
      ${errorMsg ? `<div class="notice notice-warning" style="margin-bottom: 1rem;">${e(errorMsg)}</div>` : ''}
      <div style="display:flex; flex-direction:column; gap: 8px;">
        <button type="button" class="btn btn-primary btn-block" id="btn-refresh-license" ${busy ? 'disabled' : ''}>
          ${busy ? 'Memeriksa Status...' : 'Cek Status Persetujuan'}
        </button>
        <button type="button" class="btn btn-ghost btn-block btn-sm" id="btn-cloud-signout">Keluar</button>
      </div>
    `;
  }

  function renderAuthMain(useCloud) {
    const isLogin = activeTab === 'login';
    const apiUrl = Finmate.Api ? Finmate.Api.getBaseUrl() : '';

    return `
      <div style="display:flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
        <span class="badge ${useCloud ? 'badge-success' : ''}">${useCloud ? 'FINMATE Cloud' : 'Mode Lokal'}</span>
        <div style="display:flex; gap: 6px;">
          ${apiUrl ? `<button type="button" class="btn btn-ghost btn-sm" id="btn-toggle-auth-mode">${useCloud ? 'Pakai Lokal' : 'Pakai Cloud'}</button>` : ''}
          <button type="button" class="btn btn-ghost btn-sm" id="btn-toggle-sb-cfg">Setup Server</button>
        </div>
      </div>

      ${
        showConfig
          ? `<form id="api-config-form" class="card-subtle list-stack" style="margin-bottom: 1rem;">
               <div class="text-xs fw-700 text-brown">Konfigurasi Backend Server FINMATE</div>
               <div class="form-group">
                 <label class="form-label" for="api-base-url">Backend API URL</label>
                 <input class="form-control" id="api-base-url" name="apiUrl" type="text" value="${e(apiUrl)}" placeholder="/api atau http://127.0.0.1:4001" required />
               </div>
               <div style="display:flex; gap: 8px;">
                 <button type="submit" class="btn btn-primary btn-sm">Simpan &amp; Hubungkan</button>
                 <button type="button" class="btn btn-secondary btn-sm" id="btn-close-sb-cfg">Tutup</button>
               </div>
             </form>`
          : ''
      }

      <h2 style="font-size: var(--text-xl); margin-bottom: 4px;">
        ${isLogin ? 'Masuk ke FINMATE' : (useCloud ? 'Daftar Akun Keluarga' : 'Buat Workspace Lokal')}
      </h2>
      <p class="text-sm text-muted">
        ${
          useCloud
            ? (isLogin ? 'Masuk menggunakan username (atau email lama) dan password Anda.' : 'Buat 1 lisensi keluarga berisi akun suami dan istri sekaligus.')
            : (isLogin ? 'Masuk menggunakan akun lokal yang tersimpan di perangkat ini.' : 'Mulai menyusun rencana masa depan secara lokal di perangkat Anda.')
        }
      </p>

      <div class="auth-tabs" role="tablist">
        <button type="button" class="auth-tab ${isLogin ? 'is-active' : ''}" data-auth-tab="login">Masuk</button>
        <button type="button" class="auth-tab ${!isLogin ? 'is-active' : ''}" data-auth-tab="register">Daftar Keluarga</button>
      </div>

      ${errorMsg ? `<div class="notice notice-warning" style="margin-bottom: 1rem;">${e(errorMsg)}</div>` : ''}
      ${infoMsg ? `<div class="notice notice-olive" style="margin-bottom: 1rem;">${e(infoMsg)}</div>` : ''}

      ${
        useCloud
          ? (isLogin ? renderCloudLoginForm() : renderFamilyRegisterForm())
          : (isLogin ? renderLocalLoginForm() : renderLocalRegisterForm())
      }

      ${
        useCloud && isLogin
          ? `<div style="margin-top: 1rem;">
               <button type="button" class="btn btn-ghost btn-sm btn-block" id="btn-toggle-reset">
                 ${showResetForm ? 'Tutup Form Reset Password' : 'Lupa password? Ajukan reset ke admin'}
               </button>
               ${
                 showResetForm
                   ? `<form id="req-reset-form" class="card-subtle list-stack" style="margin-top: 8px;" novalidate>
                        <div class="text-xs text-muted">Admin akan memproses reset password akun Anda secara aman.</div>
                        <div class="form-group">
                          <label class="form-label" for="rr-user">Username Anda</label>
                          <input class="form-control" id="rr-user" name="username" type="text" placeholder="contoh: budi.santoso" required />
                        </div>
                        <div class="form-group">
                          <label class="form-label" for="rr-note">Catatan (Opsional)</label>
                          <input class="form-control" id="rr-note" name="note" type="text" placeholder="Contoh: Keluarga Pratama" />
                        </div>
                        <button type="submit" class="btn btn-secondary btn-sm btn-block" ${busy ? 'disabled' : ''}>
                          Kirim Permintaan Reset
                        </button>
                      </form>`
                   : ''
               }
             </div>`
          : ''
      }

      ${
        !useCloud
          ? `<div class="divider"></div>
             <div style="text-align: center;">
               <button type="button" class="btn btn-secondary btn-block" id="btn-demo-workspace">
                 Coba Workspace Demo Keluarga
               </button>
             </div>`
          : ''
      }
    `;
  }

  function renderCloudLoginForm() {
    return `
      <form id="cloud-login-form" class="list-stack" novalidate>
        <div class="form-group">
          <label class="form-label" for="cl-username">Username atau Email</label>
          <input class="form-control" id="cl-username" name="username" type="text" placeholder="contoh: budi.santoso" autocomplete="username" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="cl-pass">Password</label>
          <input class="form-control" id="cl-pass" name="password" type="password" placeholder="Masukkan password" autocomplete="current-password" required />
        </div>
        <button type="submit" class="btn btn-primary btn-lg btn-block" ${busy ? 'disabled' : ''}>
          ${busy ? 'Memproses...' : 'Masuk ke FINMATE'}
        </button>
      </form>
    `;
  }

  function renderFamilyRegisterForm() {
    return `
      <form id="family-register-form" class="list-stack" novalidate>
        <div class="form-group">
          <label class="form-label" for="fr-family">Nama Keluarga / Workspace</label>
          <input class="form-control" id="fr-family" name="familyName" type="text" placeholder="Contoh: Keluarga Pratama" required />
        </div>

        <div class="card-subtle list-stack" style="padding: 0.85rem;">
          <div class="text-xs fw-700 text-brown" style="text-transform:uppercase; letter-spacing:0.06em;">Akun Suami</div>
          <div class="form-group">
            <label class="form-label" for="fr-h-name">Nama Suami</label>
            <input class="form-control" id="fr-h-name" name="husbandName" type="text" placeholder="Nama lengkap suami" required />
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="fr-h-user">Username Suami</label>
              <input class="form-control" id="fr-h-user" name="husbandUsername" type="text" placeholder="mis. raka.pratama" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="fr-h-pass">Password Suami</label>
              <input class="form-control" id="fr-h-pass" name="husbandPassword" type="password" placeholder="Min. 8 karakter + angka" required />
            </div>
          </div>
        </div>

        <div class="card-subtle list-stack" style="padding: 0.85rem;">
          <div class="text-xs fw-700 text-brown" style="text-transform:uppercase; letter-spacing:0.06em;">Akun Istri</div>
          <div class="form-group">
            <label class="form-label" for="fr-w-name">Nama Istri</label>
            <input class="form-control" id="fr-w-name" name="wifeName" type="text" placeholder="Nama lengkap istri" required />
          </div>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="fr-w-user">Username Istri</label>
              <input class="form-control" id="fr-w-user" name="wifeUsername" type="text" placeholder="mis. dina.pratama" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="fr-w-pass">Password Istri</label>
              <input class="form-control" id="fr-w-pass" name="wifePassword" type="password" placeholder="Min. 8 karakter + angka" required />
            </div>
          </div>
        </div>

        <div class="form-hint">Satu persetujuan admin otomatis mengaktifkan akun suami &amp; istri dalam 1 workspace bersama.</div>
        <button type="submit" class="btn btn-primary btn-lg btn-block" ${busy ? 'disabled' : ''}>
          ${busy ? 'Mendaftarkan Keluarga...' : 'Daftar Akun Keluarga'}
        </button>
      </form>
    `;
  }

  function renderLocalLoginForm() {
    return `
      <form id="auth-login-form" class="list-stack" novalidate>
        <div class="form-group">
          <label class="form-label" for="login-identifier">Email atau Kode Keluarga</label>
          <input class="form-control" id="login-identifier" name="identifier" type="text" placeholder="contoh@email.com atau FM-XXXXXX" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="login-password">Password</label>
          <input class="form-control" id="login-password" name="password" type="password" placeholder="Masukkan password" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="login-role">Masuk Sebagai</label>
          <select class="form-control" id="login-role" name="role">
            <option value="suami">Suami</option>
            <option value="istri">Istri</option>
          </select>
        </div>
        <button type="submit" class="btn btn-primary btn-lg btn-block">Masuk ke FINMATE</button>
      </form>
    `;
  }

  function renderLocalRegisterForm() {
    return `
      <form id="auth-register-form" class="list-stack" novalidate>
        <div class="form-group">
          <label class="form-label" for="reg-family">Nama Keluarga</label>
          <input class="form-control" id="reg-family" name="familyName" type="text" placeholder="Contoh: Keluarga Pratama" required />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="reg-husband">Nama Suami</label>
            <input class="form-control" id="reg-husband" name="husbandName" type="text" placeholder="Nama lengkap" />
          </div>
          <div class="form-group">
            <label class="form-label" for="reg-wife">Nama Istri</label>
            <input class="form-control" id="reg-wife" name="wifeName" type="text" placeholder="Nama lengkap" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="reg-email">Email Keluarga</label>
          <input class="form-control" id="reg-email" name="email" type="email" placeholder="keluarga@email.com" required />
        </div>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="reg-password">Password</label>
            <input class="form-control" id="reg-password" name="password" type="password" placeholder="Minimal 6 karakter" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="reg-role">Peran Anda</label>
            <select class="form-control" id="reg-role" name="role">
              <option value="suami">Suami</option>
              <option value="istri">Istri</option>
            </select>
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-lg btn-block">Buat Workspace Lokal</button>
      </form>
    `;
  }

  function bindEvents(rootEl, rerender) {
    rootEl.querySelectorAll('[data-auth-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeTab = btn.getAttribute('data-auth-tab');
        errorMsg = '';
        infoMsg = '';
        rerender();
      });
    });

    const toggleMode = rootEl.querySelector('#btn-toggle-auth-mode');
    if (toggleMode) {
      toggleMode.addEventListener('click', function () {
        authMode = isCloudActive() ? 'local' : 'cloud';
        errorMsg = '';
        infoMsg = '';
        rerender();
      });
    }

    const toggleCfg = rootEl.querySelector('#btn-toggle-sb-cfg');
    if (toggleCfg) {
      toggleCfg.addEventListener('click', function () {
        showConfig = !showConfig;
        rerender();
      });
    }

    const closeCfg = rootEl.querySelector('#btn-close-sb-cfg');
    if (closeCfg) {
      closeCfg.addEventListener('click', function () {
        showConfig = false;
        rerender();
      });
    }

    const toggleReset = rootEl.querySelector('#btn-toggle-reset');
    if (toggleReset) {
      toggleReset.addEventListener('click', function () {
        showResetForm = !showResetForm;
        errorMsg = '';
        infoMsg = '';
        rerender();
      });
    }

    const apiCfgForm = rootEl.querySelector('#api-config-form');
    if (apiCfgForm) {
      apiCfgForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        const fd = new FormData(apiCfgForm);
        const res = Finmate.Api.setBaseUrl(fd.get('apiUrl'));
        if (!res.ok) {
          errorMsg = res.error;
          rerender();
          return;
        }
        authMode = 'cloud';
        showConfig = false;
        errorMsg = '';
        infoMsg = 'URL Backend FINMATE tersimpan.';
        rerender();
      });
    }

    const refreshLicBtn = rootEl.querySelector('#btn-refresh-license');
    if (refreshLicBtn) {
      refreshLicBtn.addEventListener('click', async function () {
        busy = true;
        errorMsg = '';
        rerender();
        const wsRes = await Finmate.Api.fetchMyWorkspace();
        busy = false;
        if (!wsRes.ok) {
          errorMsg = wsRes.error;
          rerender();
          return;
        }
        if (wsRes.hasWorkspace) {
          Finmate.Store.activateApiWorkspace(wsRes);
          return;
        }
        Finmate.Store.setCloudPendingUser(wsRes.user, wsRes.license);
      });
    }

    // Cloud Login (Username or legacy Email)
    const clForm = rootEl.querySelector('#cloud-login-form');
    if (clForm) {
      clForm.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const fd = new FormData(clForm);
        busy = true;
        errorMsg = '';
        infoMsg = '';
        rerender();

        const res = await Finmate.Api.login(fd.get('username'), fd.get('password'));
        if (!res.ok) {
          busy = false;
          errorMsg = res.offline ? 'Tidak dapat terhubung ke server FINMATE.' : (res.error || 'Username atau password salah.');
          rerender();
          return;
        }

        const wsRes = await Finmate.Api.fetchMyWorkspace();
        busy = false;
        if (!wsRes.ok) {
          errorMsg = wsRes.error;
          rerender();
          return;
        }
        if (wsRes.licenseInactive || !wsRes.hasWorkspace) {
          Finmate.Store.setCloudPendingUser(wsRes.user, wsRes.license);
          return;
        }
        Finmate.Store.activateApiWorkspace(wsRes);
        Finmate.Helpers.showToast('Berhasil masuk ke FINMATE.', 'success');
      });
    }

    // Family Registration (1 License + 2 Accounts + 1 Workspace)
    const frForm = rootEl.querySelector('#family-register-form');
    if (frForm) {
      frForm.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const fd = new FormData(frForm);
        busy = true;
        errorMsg = '';
        infoMsg = '';
        rerender();

        const payload = {
          familyName: fd.get('familyName'),
          husband: {
            name: fd.get('husbandName'),
            username: fd.get('husbandUsername'),
            password: fd.get('husbandPassword')
          },
          wife: {
            name: fd.get('wifeName'),
            username: fd.get('wifeUsername'),
            password: fd.get('wifePassword')
          }
        };

        const res = await Finmate.Api.registerFamily(payload);
        busy = false;
        if (!res.ok) {
          errorMsg = res.offline ? 'Layanan sedang tidak tersedia.' : res.error;
          rerender();
          return;
        }
        infoMsg = res.message || 'Registrasi keluarga berhasil! Menunggu persetujuan admin.';
        activeTab = 'login';
        rerender();
      });
    }

    // Request password reset to Admin
    const rrForm = rootEl.querySelector('#req-reset-form');
    if (rrForm) {
      rrForm.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const fd = new FormData(rrForm);
        busy = true;
        errorMsg = '';
        infoMsg = '';
        rerender();
        const res = await Finmate.Api.requestPasswordReset(fd.get('username'), fd.get('note'));
        busy = false;
        if (!res.ok) {
          errorMsg = res.error || 'Gagal mengirim permintaan reset password.';
        } else {
          infoMsg = res.message || 'Permintaan reset password telah dikirim ke admin.';
          showResetForm = false;
        }
        rerender();
      });
    }

    const cloudSignout = rootEl.querySelector('#btn-cloud-signout');
    if (cloudSignout) {
      cloudSignout.addEventListener('click', function () {
        Finmate.Store.logout();
      });
    }

    // Local Login & Register
    const loginForm = rootEl.querySelector('#auth-login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        const fd = new FormData(loginForm);
        const res = Finmate.Storage.loginFamily({
          identifier: fd.get('identifier'),
          password: fd.get('password'),
          role: fd.get('role')
        });
        if (!res.ok) {
          errorMsg = res.error;
          rerender();
          return;
        }
        errorMsg = '';
        Finmate.Store.setAuth(res.session, res.workspace);
        Finmate.Helpers.showToast('Selamat datang kembali di FINMATE.', 'success');
      });
    }

    const regForm = rootEl.querySelector('#auth-register-form');
    if (regForm) {
      regForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        const fd = new FormData(regForm);
        const res = Finmate.Storage.registerFamily({
          familyName: fd.get('familyName'),
          husbandName: fd.get('husbandName'),
          wifeName: fd.get('wifeName'),
          email: fd.get('email'),
          password: fd.get('password'),
          role: fd.get('role')
        });
        if (!res.ok) {
          errorMsg = res.error;
          rerender();
          return;
        }
        errorMsg = '';
        Finmate.Store.setAuth(res.session, res.workspace);
        Finmate.Helpers.showToast('Workspace keluarga lokal berhasil dibuat.', 'success');
      });
    }

    const demoBtn = rootEl.querySelector('#btn-demo-workspace');
    if (demoBtn) {
      demoBtn.addEventListener('click', function () {
        const res = Finmate.Storage.enterDemoWorkspace();
        errorMsg = '';
        Finmate.Store.setAuth(res.session, res.workspace);
        Finmate.Helpers.showToast('Masuk ke Workspace Demo Keluarga.', 'success');
      });
    }
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.Auth = {
    render,
    bindEvents
  };
})(window);
