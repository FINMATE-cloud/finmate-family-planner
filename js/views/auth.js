/* ==========================================================================
   FINMATE – Authentication & Couple Workspace Onboarding (Local + Cloud)
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;

  let activeTab = 'login';     // login | register
  let authMode = 'auto';       // auto | cloud | local
  let onboardTab = 'create';   // create | join (for cloud user without workspace)
  let showConfig = false;
  let busy = false;
  let errorMsg = '';
  let infoMsg = '';
  let pendingVerifyEmail = '';
  let verifyState = null;      // null | { status: 'loading'|'success'|'error', message: string, tokenHandled: string }
  let resendBusy = false;

  function parseVerifyTokenFromHash() {
    try {
      const hash = String((global.location && global.location.hash) || '');
      const match = hash.match(/^#\/?verify-email(?:\?(.*))?$/i);
      if (!match) return null;
      const params = new URLSearchParams(match[1] || '');
      return (params.get('token') || '').trim();
    } catch (_) {
      return null;
    }
  }

  function clearVerifyHash() {
    try {
      if (global.history && typeof global.history.replaceState === 'function') {
        global.history.replaceState(null, '', global.location.pathname + global.location.search);
      } else {
        global.location.hash = '';
      }
    } catch (_) {}
  }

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
    const cloudConfigured = Finmate.SupabaseConfig && Finmate.SupabaseConfig.isConfigured();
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
              <span class="auth-feature-pill">Kolaborasi Suami &amp; Istri</span>
              <span class="auth-feature-pill">Cloud Sync Aman</span>
              <span class="auth-feature-pill">PDF A4 &amp; Excel 10 Sheet</span>
            </div>

            <div class="auth-status-bar">
              <span class="auth-status-dot"></span>
              <span>${useCloud ? (isApiActive() ? 'FINMATE Cloud Aktif' : 'Cloud Sync Aktif') : 'Mode Lokal (Offline Ready)'}</span>
            </div>
          </div>
        </section>

        <section class="auth-panel">
          <div class="auth-card">
            ${
              verifyState
                ? renderEmailVerificationResult()
                : (cloudUser ? renderCloudOnboarding(cloudUser) : renderAuthMain(useCloud, cloudConfigured))
            }
          </div>
        </section>
      </div>
    `;
  }

  function renderEmailVerificationResult() {
    const isOk = verifyState.status === 'success';
    const isLoading = verifyState.status === 'loading';
    return `
      <span class="badge ${isOk ? 'badge-success' : (isLoading ? 'badge-warning' : 'badge-danger')}" style="margin-bottom: 10px;">
        ${isOk ? 'Terverifikasi' : (isLoading ? 'Memverifikasi...' : 'Verifikasi Gagal')}
      </span>
      <h2 style="font-size: var(--text-xl); margin-bottom: 6px;">
        ${isOk ? 'Email Berhasil Diverifikasi' : (isLoading ? 'Memverifikasi Email Anda' : 'Tautan Verifikasi Tidak Valid')}
      </h2>
      <p class="text-sm text-muted" style="margin-bottom: 1.25rem;">
        ${e(verifyState.message || (isLoading ? 'Mohon tunggu sebentar...' : 'Tautan tidak valid, sudah digunakan, atau telah kedaluwarsa.'))}
      </p>
      ${
        isOk
          ? `<button type="button" class="btn btn-primary btn-lg btn-block" id="btn-back-to-login">Kembali ke Halaman Login</button>`
          : `<div style="display:flex; flex-direction:column; gap: 10px;">
               <form id="verify-resend-form" class="list-stack" novalidate>
                 <div class="form-group">
                   <label class="form-label" for="vr-email">Kirim Ulang Tautan Verifikasi</label>
                   <input class="form-control" id="vr-email" name="email" type="email" value="${e(pendingVerifyEmail)}" placeholder="nama@email.com" required />
                 </div>
                 <button type="submit" class="btn btn-primary btn-block" ${resendBusy ? 'disabled' : ''}>
                   ${resendBusy ? 'Mengirim Ulang...' : 'Kirim Ulang Email Verifikasi'}
                 </button>
               </form>
               ${infoMsg ? `<div class="notice notice-olive">${e(infoMsg)}</div>` : ''}
               ${errorMsg ? `<div class="notice notice-warning">${e(errorMsg)}</div>` : ''}
               <button type="button" class="btn btn-secondary btn-block" id="btn-back-to-login">Kembali ke Halaman Login</button>
             </div>`
      }
    `;
  }

  function renderCloudOnboarding(user) {
    const license = Finmate.Store.state.cloudLicense;
    const apiMode = isApiActive();

    // If user is on Express API and license is not active yet -> show Pending/Inactive License screen (unless accepting spouse invite)
    if (apiMode && license && license.status !== 'active' && onboardTab !== 'join') {
      return `
        <span class="badge badge-warning" style="margin-bottom: 8px;">Lisensi: ${e(String(license.status).toUpperCase())}</span>
        <h2 style="font-size: var(--text-xl); margin-bottom: 4px;">Menunggu Aktivasi Lisensi</h2>
        <p class="text-sm text-muted" style="margin-bottom: 1rem;">
          Akun <strong>${e(user.email)}</strong> sudah terdaftar dengan Lifetime License (<code>${e(license.licenseKey || '—')}</code>), namun statusnya saat ini masih <strong>${e(license.status)}</strong>.
        </p>
        <div class="notice notice-olive" style="margin-bottom: 1rem;">
          <div class="text-xs">Jika Anda adalah pasangan yang diundang, klik <strong>Terima Undangan Pasangan</strong> di bawah untuk langsung bergabung ke workspace keluarga.</div>
        </div>
        <div style="display:flex; flex-direction:column; gap: 8px;">
          <button type="button" class="btn btn-primary btn-block" id="btn-refresh-license" ${busy ? 'disabled' : ''}>
            ${busy ? 'Memeriksa...' : 'Cek Status Lisensi'}
          </button>
          <button type="button" class="btn btn-secondary btn-block" data-onboard-tab="join">
            Terima Undangan Pasangan
          </button>
          <button type="button" class="btn btn-ghost btn-block btn-sm" id="btn-cloud-signout">Keluar</button>
        </div>
      `;
    }

    const isCreate = onboardTab === 'create';
    return `
      <span class="badge badge-success" style="margin-bottom: 8px;">Login Cloud: ${e(user.email)}</span>
      <h2 style="font-size: var(--text-xl); margin-bottom: 4px;">Siapkan Family Workspace</h2>
      <p class="text-sm text-muted">Buat workspace keluarga baru atau gabung dengan kode undangan dari pasangan Anda.</p>

      <div class="auth-tabs" role="tablist">
        <button type="button" class="auth-tab ${isCreate ? 'is-active' : ''}" data-onboard-tab="create">Buat Workspace</button>
        <button type="button" class="auth-tab ${!isCreate ? 'is-active' : ''}" data-onboard-tab="join">Gabung via Kode</button>
      </div>

      ${errorMsg ? `<div class="notice notice-warning" style="margin-bottom: 1rem;">${e(errorMsg)}</div>` : ''}

      ${
        isCreate
          ? `<form id="cloud-create-ws-form" class="list-stack" novalidate>
               <div class="form-group">
                 <label class="form-label" for="cw-family">Nama Keluarga</label>
                 <input class="form-control" id="cw-family" name="familyName" type="text" placeholder="Contoh: Keluarga Pratama" required />
               </div>
               <div class="form-grid">
                 <div class="form-group">
                   <label class="form-label" for="cw-name">Nama Anda</label>
                   <input class="form-control" id="cw-name" name="displayName" type="text" placeholder="Nama lengkap" required />
                 </div>
                 <div class="form-group">
                   <label class="form-label" for="cw-role">Peran Anda</label>
                   <select class="form-control" id="cw-role" name="role">
                     <option value="husband">Suami (Husband)</option>
                     <option value="wife">Istri (Wife)</option>
                   </select>
                 </div>
               </div>
               <button type="submit" class="btn btn-primary btn-lg btn-block" ${busy ? 'disabled' : ''}>
                 ${busy ? 'Membuat Workspace...' : 'Buat Family Workspace'}
               </button>
             </form>`
          : `<form id="cloud-join-ws-form" class="list-stack" novalidate>
               <div class="form-group">
                 <label class="form-label" for="jw-code">Kode Undangan Pasangan</label>
                 <input class="form-control" id="jw-code" name="inviteCode" type="text" placeholder="FM-XXXX-XXXX" required />
               </div>
               <div class="form-group">
                 <label class="form-label" for="jw-name">Nama Anda</label>
                 <input class="form-control" id="jw-name" name="displayName" type="text" placeholder="Nama lengkap Anda" required />
               </div>
               <button type="submit" class="btn btn-primary btn-lg btn-block" ${busy ? 'disabled' : ''}>
                 ${busy ? 'Memverifikasi Kode...' : 'Gabung ke Workspace Keluarga'}
               </button>
             </form>`
      }

      <div class="divider"></div>
      <button type="button" class="btn btn-ghost btn-block btn-sm" id="btn-cloud-signout">Keluar dari akun cloud</button>
    `;
  }

  function renderAuthMain(useCloud, cloudConfigured) {
    const isLogin = activeTab === 'login';
    const apiUrl = Finmate.Api ? Finmate.Api.getBaseUrl() : '';
    const hasBackend = Boolean(apiUrl) || cloudConfigured;

    return `
      <div style="display:flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
        <span class="badge ${useCloud ? 'badge-success' : ''}">${isApiActive() ? 'FINMATE Cloud API' : (useCloud ? 'Cloud Mode' : 'Mode Lokal')}</span>
        <div style="display:flex; gap: 6px;">
          ${hasBackend ? `<button type="button" class="btn btn-ghost btn-sm" id="btn-toggle-auth-mode">${useCloud ? 'Pakai Lokal' : 'Pakai Cloud'}</button>` : ''}
          <button type="button" class="btn btn-ghost btn-sm" id="btn-toggle-sb-cfg">Setup Server</button>
        </div>
      </div>

      ${
        showConfig
          ? `<form id="api-config-form" class="card-subtle list-stack" style="margin-bottom: 1rem;">
               <div class="text-xs fw-700 text-brown">Konfigurasi Backend Server FINMATE</div>
               <div class="form-group">
                 <label class="form-label" for="api-base-url">Backend API URL</label>
                 <input class="form-control" id="api-base-url" name="apiUrl" type="text" value="${e(apiUrl)}" placeholder="/api atau http://127.0.0.1:4000" required />
               </div>
               <div style="display:flex; gap: 8px;">
                 <button type="submit" class="btn btn-primary btn-sm">Simpan &amp; Hubungkan</button>
                 <button type="button" class="btn btn-secondary btn-sm" id="btn-close-sb-cfg">Tutup</button>
               </div>
             </form>`
          : ''
      }

      <h2 style="font-size: var(--text-xl); margin-bottom: 4px;">
        ${isLogin ? 'Masuk ke FINMATE' : (useCloud ? 'Daftar Akun Cloud' : 'Buat Akun Keluarga Lokal')}
      </h2>
      <p class="text-sm text-muted">
        ${
          useCloud
            ? (isLogin ? 'Masuk dengan akun email Anda untuk sinkronisasi bersama pasangan.' : 'Buat akun pribadi (Suami atau Istri), lalu buat atau gabung workspace keluarga.')
            : (isLogin ? 'Masuk menggunakan email atau Kode Keluarga yang tersimpan di perangkat ini.' : 'Mulai menyusun rencana masa depan secara lokal di perangkat Anda.')
        }
      </p>

      <div class="auth-tabs" role="tablist">
        <button type="button" class="auth-tab ${isLogin ? 'is-active' : ''}" data-auth-tab="login">Masuk</button>
        <button type="button" class="auth-tab ${!isLogin ? 'is-active' : ''}" data-auth-tab="register">Daftar</button>
      </div>

      ${errorMsg ? `<div class="notice notice-warning" style="margin-bottom: 1rem;"><div>${e(errorMsg)}</div></div>` : ''}
      ${
        pendingVerifyEmail && isLogin && useCloud
          ? `<div class="card-subtle" style="margin-bottom: 1rem; display:flex; flex-direction:column; gap: 8px;">
               <div class="text-xs text-muted">Email <strong>${e(pendingVerifyEmail)}</strong> belum diverifikasi.</div>
               <button type="button" class="btn btn-secondary btn-sm btn-block" id="btn-resend-verification" ${resendBusy ? 'disabled' : ''}>
                 ${resendBusy ? 'Mengirim Permintaan...' : 'Kirim Ulang Email Verifikasi'}
               </button>
             </div>`
          : ''
      }
      ${infoMsg ? `<div class="notice notice-olive" style="margin-bottom: 1rem;">${e(infoMsg)}</div>` : ''}

      ${useCloud ? (isLogin ? renderCloudLoginForm() : renderCloudRegisterForm()) : (isLogin ? renderLocalLoginForm() : renderLocalRegisterForm())}

      ${
        useCloud
          ? `<div class="divider"></div>
             <p class="text-xs text-muted" style="text-align:center;">
               Akses Cloud terbatas hanya untuk email yang telah diizinkan admin &amp; terverifikasi.
             </p>`
          : `<div class="divider"></div>
             <div style="text-align: center;">
               <button type="button" class="btn btn-secondary btn-block" id="btn-demo-workspace">
                 Coba Workspace Demo Keluarga
               </button>
             </div>`
      }
    `;
  }

  function renderCloudLoginForm() {
    return `
      <form id="cloud-login-form" class="list-stack" novalidate>
        <div class="form-group">
          <label class="form-label" for="cl-email">Email</label>
          <input class="form-control" id="cl-email" name="email" type="email" placeholder="nama@email.com" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="cl-pass">Password</label>
          <input class="form-control" id="cl-pass" name="password" type="password" placeholder="Masukkan password" required />
        </div>
        <button type="submit" class="btn btn-primary btn-lg btn-block" ${busy ? 'disabled' : ''}>
          ${busy ? 'Memproses...' : 'Masuk dengan Cloud'}
        </button>
      </form>
    `;
  }

  function renderCloudRegisterForm() {
    return `
      <form id="cloud-register-form" class="list-stack" novalidate>
        <div class="form-group">
          <label class="form-label" for="cr-name">Nama Lengkap Anda</label>
          <input class="form-control" id="cr-name" name="displayName" type="text" placeholder="Contoh: Raka Pratama" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="cr-email">Email</label>
          <input class="form-control" id="cr-email" name="email" type="email" placeholder="nama@email.com" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="cr-pass">Password</label>
          <input class="form-control" id="cr-pass" name="password" type="password" placeholder="Minimal 6 karakter" required />
        </div>
        <button type="submit" class="btn btn-primary btn-lg btn-block" ${busy ? 'disabled' : ''}>
          ${busy ? 'Mendaftarkan...' : 'Daftar Akun Cloud'}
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
    // Handle #/verify-email?token=... link automatically
    const hashToken = parseVerifyTokenFromHash();
    if (hashToken && (!verifyState || verifyState.tokenHandled !== hashToken)) {
      verifyState = { status: 'loading', message: 'Memverifikasi tautan email Anda...', tokenHandled: hashToken };
      errorMsg = '';
      infoMsg = '';
      clearVerifyHash();
      if (Finmate.Api && Finmate.Api.isConfigured()) {
        Finmate.Api.verifyEmail(hashToken).then(function (res) {
          if (res.ok) {
            verifyState = { status: 'success', message: res.message || 'Email berhasil diverifikasi. Silakan login.', tokenHandled: hashToken };
          } else {
            verifyState = { status: 'error', message: res.error || 'Tautan verifikasi tidak valid atau sudah kedaluwarsa.', tokenHandled: hashToken };
          }
          rerender();
        });
      } else {
        verifyState = { status: 'error', message: 'Layanan backend FINMATE belum terhubung.', tokenHandled: hashToken };
      }
    }

    const backLoginBtn = rootEl.querySelector('#btn-back-to-login');
    if (backLoginBtn) {
      backLoginBtn.addEventListener('click', function () {
        verifyState = null;
        errorMsg = '';
        infoMsg = '';
        activeTab = 'login';
        rerender();
      });
    }

    const vrForm = rootEl.querySelector('#verify-resend-form');
    if (vrForm) {
      vrForm.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const fd = new FormData(vrForm);
        const email = String(fd.get('email') || '').trim();
        if (!email) {
          errorMsg = 'Masukkan alamat email yang terdaftar.';
          rerender();
          return;
        }
        resendBusy = true;
        errorMsg = '';
        infoMsg = '';
        rerender();
        const res = await Finmate.Api.resendVerification(email);
        resendBusy = false;
        if (!res.ok) {
          errorMsg = res.offline ? 'Layanan email sedang tidak tersedia.' : (res.error || 'Gagal mengirim ulang email verifikasi.');
        } else {
          infoMsg = res.message || 'Permintaan kirim ulang telah diproses.';
        }
        rerender();
      });
    }

    const resendBtn = rootEl.querySelector('#btn-resend-verification');
    if (resendBtn) {
      resendBtn.addEventListener('click', async function () {
        if (!pendingVerifyEmail) return;
        resendBusy = true;
        errorMsg = '';
        infoMsg = '';
        rerender();
        const res = await Finmate.Api.resendVerification(pendingVerifyEmail);
        resendBusy = false;
        if (!res.ok) {
          errorMsg = res.offline ? 'Layanan email sedang tidak tersedia.' : (res.error || 'Gagal mengirim ulang email verifikasi.');
        } else {
          infoMsg = res.message || 'Permintaan kirim ulang verifikasi telah diproses.';
        }
        rerender();
      });
    }

    rootEl.querySelectorAll('[data-auth-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeTab = btn.getAttribute('data-auth-tab');
        errorMsg = '';
        infoMsg = '';
        rerender();
      });
    });

    rootEl.querySelectorAll('[data-onboard-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        onboardTab = btn.getAttribute('data-onboard-tab');
        errorMsg = '';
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
        infoMsg = 'URL Backend FINMATE tersimpan. Silakan masuk atau daftar akun.';
        rerender();
      });
    }

    const refreshLicBtn = rootEl.querySelector('#btn-refresh-license');
    if (refreshLicBtn) {
      refreshLicBtn.addEventListener('click', async function () {
        busy = true;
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

    // Cloud Login (FINMATE Express API or legacy Supabase)
    const clForm = rootEl.querySelector('#cloud-login-form');
    if (clForm) {
      clForm.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const fd = new FormData(clForm);
        busy = true;
        errorMsg = '';
        rerender();

        if (isApiActive()) {
          const submittedEmail = String(fd.get('email') || '').trim();
          const res = await Finmate.Api.login(submittedEmail, fd.get('password'));
          if (!res.ok) {
            busy = false;
            if (res.code === 'EMAIL_NOT_VERIFIED') {
              pendingVerifyEmail = submittedEmail;
              errorMsg = 'Email belum diverifikasi. Silakan verifikasi email Anda terlebih dahulu sebelum login.';
            } else if (res.offline) {
              pendingVerifyEmail = '';
              errorMsg = 'Tidak dapat terhubung ke server FINMATE. Layanan sedang tidak tersedia.';
            } else {
              pendingVerifyEmail = '';
              errorMsg = res.error || 'Email atau password salah.';
            }
            rerender();
            return;
          }
          pendingVerifyEmail = '';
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
          Finmate.Helpers.showToast('Berhasil masuk ke FINMATE Cloud.', 'success');
          return;
        }

        const res = await Finmate.Cloud.signIn(fd.get('email'), fd.get('password'));
        if (!res.ok) {
          busy = false;
          errorMsg = res.error;
          rerender();
          return;
        }

        const wsRes = await Finmate.Cloud.fetchMyWorkspace();
        busy = false;
        if (!wsRes.ok) {
          errorMsg = wsRes.error;
          rerender();
          return;
        }
        if (!wsRes.hasWorkspace) {
          Finmate.Store.setCloudPendingUser(wsRes.user);
          return;
        }
        Finmate.Store.activateCloudWorkspace(wsRes);
        Finmate.Helpers.showToast('Berhasil masuk ke workspace cloud keluarga.', 'success');
      });
    }

    // Cloud Register
    const crForm = rootEl.querySelector('#cloud-register-form');
    if (crForm) {
      crForm.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const fd = new FormData(crForm);
        busy = true;
        errorMsg = '';
        infoMsg = '';
        rerender();

        if (isApiActive()) {
          const submittedEmail = String(fd.get('email') || '').trim();
          const res = await Finmate.Api.register(submittedEmail, fd.get('password'), fd.get('displayName'));
          busy = false;
          if (!res.ok) {
            errorMsg = res.offline ? 'Layanan sedang tidak tersedia. Coba beberapa saat lagi.' : res.error;
            rerender();
            return;
          }
          pendingVerifyEmail = submittedEmail;
          if (res.emailDispatched === false) {
            infoMsg = 'Pendaftaran berhasil! Lisensi Anda masih berstatus pending. Email verifikasi belum dapat dikirim saat ini karena layanan email sedang tidak aktif.';
          } else {
            infoMsg = 'Pendaftaran berhasil! Kami telah mengirim tautan verifikasi ke email Anda. Silakan verifikasi email lalu login setelah lisensi diaktifkan admin.';
          }
          activeTab = 'login';
          rerender();
          return;
        }

        const res = await Finmate.Cloud.signUp(fd.get('email'), fd.get('password'), fd.get('displayName'));
        busy = false;
        if (!res.ok) {
          errorMsg = res.error;
          rerender();
          return;
        }
        if (res.needsEmailConfirm) {
          infoMsg = 'Pendaftaran berhasil! Periksa email Anda untuk verifikasi, lalu masuk kembali.';
          activeTab = 'login';
          rerender();
          return;
        }
        Finmate.Store.setCloudPendingUser(res.user);
      });
    }

    // Cloud Onboarding: Create Workspace
    const cwForm = rootEl.querySelector('#cloud-create-ws-form');
    if (cwForm) {
      cwForm.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const fd = new FormData(cwForm);
        busy = true;
        errorMsg = '';
        rerender();

        const res = isApiActive()
          ? await Finmate.Api.createWorkspace(fd.get('familyName'), fd.get('role'), fd.get('displayName'))
          : await Finmate.Cloud.createWorkspace(fd.get('familyName'), fd.get('role'), fd.get('displayName'));
        busy = false;
        if (!res.ok) {
          errorMsg = res.error;
          rerender();
          return;
        }
        if (isApiActive()) Finmate.Store.activateApiWorkspace(res);
        else Finmate.Store.activateCloudWorkspace(res);
        Finmate.Helpers.showToast('Family Workspace cloud berhasil dibuat!', 'success');
      });
    }

    // Cloud Onboarding: Join via Code
    const jwForm = rootEl.querySelector('#cloud-join-ws-form');
    if (jwForm) {
      jwForm.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const fd = new FormData(jwForm);
        busy = true;
        errorMsg = '';
        rerender();

        const res = isApiActive()
          ? await Finmate.Api.acceptSpouseInvitation(fd.get('inviteCode'), fd.get('displayName'))
          : await Finmate.Cloud.joinWorkspaceByCode(fd.get('inviteCode'), fd.get('displayName'));
        busy = false;
        if (!res.ok) {
          errorMsg = res.error;
          rerender();
          return;
        }
        if (isApiActive()) Finmate.Store.activateApiWorkspace(res);
        else Finmate.Store.activateCloudWorkspace(res);
        Finmate.Helpers.showToast('Berhasil bergabung ke workspace keluarga!', 'success');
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
