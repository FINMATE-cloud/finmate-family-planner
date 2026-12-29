/* ==========================================================================
   FINMATE – Dedicated Admin Dashboard Application (Phase 4)
   Separate from user planner; strictly requires accountRole === 'admin'
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;
  const Calc = Finmate.Calc;

  const API_URL_KEY = 'finmate_api_base_url_v1';

  const state = {
    apiUrl: '',
    user: null,
    csrfToken: '',
    tab: 'dashboard', // dashboard | users | licenses | orders | families | audit
    drawerOpen: false,
    loading: false,
    error: '',
    search: '',
    statusFilter: '',
    stats: null,
    users: [],
    licenses: [],
    orders: [],
    families: [],
    logs: []
  };

  function getApiUrl() {
    try {
      const v = global.localStorage.getItem(API_URL_KEY);
      if (v) return String(v).trim().replace(/\/+$/, '');
    } catch (_) {}
    try {
      const proto = global.location && global.location.protocol;
      if (proto === 'https:' || proto === 'http:') return '/api';
    } catch (_) {}
    return 'http://127.0.0.1:4000';
  }

  function saveApiUrl(url) {
    const clean = String(url || '').trim().replace(/\/+$/, '');
    if (!clean || (!clean.startsWith('/') && !/^https?:\/\//i.test(clean))) return false;
    global.localStorage.setItem(API_URL_KEY, clean);
    state.apiUrl = clean;
    return true;
  }

  function buildRequestUrl(baseUrl, apiPath) {
    if (baseUrl === '/api' && apiPath.startsWith('/api/')) return apiPath;
    if (baseUrl.endsWith('/api') && apiPath.startsWith('/api/')) return baseUrl + apiPath.slice(4);
    return baseUrl + apiPath;
  }

  function readCsrfCookie() {
    if (state.csrfToken) return state.csrfToken;
    try {
      const m = (document.cookie || '').match(/(?:^|;\s*)finmate_csrf=([^;]+)/);
      return m ? decodeURIComponent(m[1]) : '';
    } catch (_) {
      return '';
    }
  }

  async function api(method, apiPath, body) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET' && method !== 'HEAD') {
      const csrf = readCsrfCookie();
      if (csrf) headers['X-CSRF-Token'] = csrf;
    }
    try {
      const res = await fetch(buildRequestUrl(state.apiUrl, apiPath), {
        method,
        credentials: 'include',
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
      });
      let json = {};
      try { json = await res.json(); } catch (_) {}
      if (json && json.csrfToken) state.csrfToken = json.csrfToken;
      if (!res.ok) return Object.assign({ ok: false, status: res.status, error: 'Permintaan gagal.' }, json);
      return Object.assign({ ok: true, status: res.status }, json);
    } catch (_) {
      return { ok: false, error: 'Server backend FINMATE tidak dapat dijangkau.' };
    }
  }

  function statusBadge(st) {
    if (st === 'active' || st === 'paid') return `<span class="badge badge-success">${e(st)}</span>`;
    if (st === 'pending') return `<span class="badge badge-warning">${e(st)}</span>`;
    if (st === 'suspended' || st === 'revoked' || st === 'cancelled') return `<span class="badge badge-danger">${e(st)}</span>`;
    return `<span class="badge">${e(st || '—')}</span>`;
  }

  async function loadCurrentTab() {
    if (!state.user) return;
    state.loading = true;
    render();

    const q = encodeURIComponent(state.search || '');
    const st = encodeURIComponent(state.statusFilter || '');

    if (state.tab === 'dashboard') {
      const res = await api('GET', '/api/admin/stats');
      if (res.ok) state.stats = res.stats;
    } else if (state.tab === 'users') {
      const res = await api('GET', `/api/admin/users?q=${q}`);
      if (res.ok) state.users = res.users || [];
    } else if (state.tab === 'licenses') {
      const res = await api('GET', `/api/admin/licenses?q=${q}&status=${st}`);
      if (res.ok) state.licenses = res.licenses || [];
    } else if (state.tab === 'orders') {
      const res = await api('GET', `/api/admin/orders?q=${q}&status=${st}`);
      if (res.ok) state.orders = res.orders || [];
    } else if (state.tab === 'families') {
      const res = await api('GET', `/api/admin/families?q=${q}`);
      if (res.ok) state.families = res.families || [];
    } else if (state.tab === 'audit') {
      const res = await api('GET', '/api/admin/audit-logs?limit=100');
      if (res.ok) state.logs = res.logs || [];
    }

    state.loading = false;
    render();
  }

  function renderLogin() {
    return `
      <div class="auth-page">
        <section class="auth-showcase">
          <div>
            <div class="brand-mark" style="margin-bottom: 2rem;">
              ${Finmate.UI.renderLogo(50)}
              <div>
                <div class="brand-name" style="color: var(--color-cream); font-size: 1.4rem;">FINMATE ADMIN</div>
                <div class="brand-tagline" style="color: #D7B67E;">License &amp; Family Control Panel by @aleriska</div>
              </div>
            </div>
            <h1>Kelola Pengguna &amp; Lifetime License dengan Aman.</h1>
            <p class="auth-showcase-sub">
              Panel administrasi terpisah untuk memantau statistik registrasi, memverifikasi pembayaran, mengaktifkan lisensi lifetime, dan meninjau audit log.
            </p>
          </div>
          <div class="text-xs" style="color: #BFB3A2;">Hanya akun dengan role admin yang diizinkan mengakses halaman ini.</div>
        </section>

        <section class="auth-panel">
          <div class="auth-card">
            <h2 style="font-size: var(--text-xl); margin-bottom: 4px;">Login Admin FINMATE</h2>
            <p class="text-sm text-muted" style="margin-bottom: 1.25rem;">Masuk menggunakan akun admin yang telah di-bootstrap.</p>
            ${state.error ? `<div class="notice notice-warning" style="margin-bottom: 1rem;">${e(state.error)}</div>` : ''}
            <form id="admin-login-form" class="list-stack" novalidate>
              <div class="form-group">
                <label class="form-label" for="adm-api">Backend API URL</label>
                <input class="form-control" id="adm-api" name="apiUrl" type="text" value="${e(state.apiUrl)}" placeholder="/api" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="adm-email">Username atau Email Admin</label>
                <input class="form-control" id="adm-email" name="username" type="text" placeholder="admin" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="adm-pass">Password</label>
                <input class="form-control" id="adm-pass" name="password" type="password" placeholder="Masukkan password" required />
              </div>
              <button type="submit" class="btn btn-primary btn-lg btn-block" ${state.loading ? 'disabled' : ''}>
                ${state.loading ? 'Memverifikasi...' : 'Masuk ke Admin Panel'}
              </button>
            </form>
            <div class="divider"></div>
            <a href="index.html" class="btn btn-ghost btn-block btn-sm">← Kembali ke Aplikasi Pengguna</a>
          </div>
        </section>
      </div>
    `;
  }

  function renderMainContent() {
    if (state.loading && !state.stats && state.tab === 'dashboard') {
      return '<div class="card"><p class="text-sm text-muted">Memuat data admin...</p></div>';
    }

    if (state.tab === 'dashboard') {
      const s = state.stats || {};
      return `
        ${Finmate.UI.renderPageHeader('Admin Dashboard', 'Ringkasan pengguna, status lifetime license, workspace keluarga, dan aktivitas 30 hari terakhir.', '<button type="button" class="btn btn-secondary btn-sm" id="btn-admin-refresh">Refresh Data</button>')}
        <section class="kpi-grid" style="margin-bottom: var(--space-5);">
          ${Finmate.UI.renderKpiCard({ label: 'Total Pengguna', value: String(s.total_users || 0), meta: `+${s.registrations_30d || 0} dalam 30 hari`, icon: 'users' })}
          ${Finmate.UI.renderKpiCard({ label: 'Lisensi Aktif', value: String(s.active_licenses || 0), meta: `+${s.activations_30d || 0} aktivasi (30 hari)`, icon: 'check' })}
          ${Finmate.UI.renderKpiCard({ label: 'Lisensi Pending', value: String(s.pending_licenses || 0), meta: 'Menunggu verifikasi/aktivasi', icon: 'calendar' })}
          ${Finmate.UI.renderKpiCard({ label: 'Total Workspace', value: String(s.total_workspaces || 0), meta: `${s.paid_orders || 0} pesanan lunas · ${s.pending_orders || 0} pending`, icon: 'building' })}
        </section>
        <section class="kpi-grid">
          ${Finmate.UI.renderKpiCard({ label: 'Lisensi Suspended', value: String(s.suspended_licenses || 0), meta: 'Ditangguhkan sementara', icon: 'clipboard' })}
          ${Finmate.UI.renderKpiCard({ label: 'Lisensi Revoked', value: String(s.revoked_licenses || 0), meta: 'Dicabut permanen', icon: 'trash' })}
          ${Finmate.UI.renderKpiCard({ label: 'Total Pesanan', value: String(s.total_orders || 0), meta: 'Purchase orders tercatat', icon: 'wallet' })}
          ${Finmate.UI.renderKpiCard({ label: 'Jenis Lisensi', value: 'Lifetime', meta: 'Tanpa tanggal kedaluwarsa (maks. 2 anggota)', icon: 'sparkles' })}
        </section>
      `;
    }

    if (state.tab === 'users') {
      return `
        ${Finmate.UI.renderPageHeader('User Management', 'Cari dan pantau seluruh akun pengguna FINMATE beserta workspace-nya.')}
        <div class="card">
          <div class="filter-bar">
            <input class="form-control" id="adm-search" type="search" value="${e(state.search)}" placeholder="Cari email atau nama pengguna..." style="max-width: 320px;" />
            <button type="button" class="btn btn-secondary btn-sm" id="btn-adm-search">Cari</button>
          </div>
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead><tr><th>Pengguna</th><th>Role</th><th>Status Akun</th><th>Lisensi</th><th>Workspace</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.users.map((u) => `
                  <tr>
                    <td><div class="fw-600 text-brown">${e(u.display_name || '—')}</div><div class="text-xs text-muted">${u.username ? '@' + e(u.username) : ''}${u.username && u.email ? ' · ' : ''}${e(u.email || '')}</div></td>
                    <td><span class="badge">${e(u.account_role)}</span></td>
                    <td>${statusBadge(u.is_active ? 'active' : 'suspended')}</td>
                    <td>${statusBadge(u.license_status || 'none')}<div class="admin-code text-muted">${e(u.license_key || '')}</div></td>
                    <td>${u.family_name ? `${e(u.family_name)} <span class="text-xs text-muted">(${e(u.workspace_role || '')})</span>` : '<span class="text-xs text-muted">Belum ada</span>'}</td>
                    <td><button type="button" class="btn btn-secondary btn-sm" data-reset-user="${e(u.id)}" data-reset-name="${e(u.username || u.display_name || u.email || '')}">Reset Password</button></td>
                  </tr>`).join('') || '<tr><td colspan="6" class="text-muted">Tidak ada pengguna ditemukan.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    if (state.tab === 'licenses') {
      return `
        ${Finmate.UI.renderPageHeader('License Management', 'Kelola Lifetime License: aktivasi, suspend, revoke, dan tinjau riwayat status.')}
        <div class="card">
          <div class="filter-bar">
            <input class="form-control" id="adm-search" type="search" value="${e(state.search)}" placeholder="Cari license key atau email..." style="max-width: 280px;" />
            <div class="filter-controls">
              <select class="form-control" id="adm-status-filter">
                <option value="">Semua Status</option>
                ${['pending', 'active', 'suspended', 'revoked'].map((s) => `<option value="${s}" ${state.statusFilter === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-adm-search">Terapkan</button>
            </div>
          </div>
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead><tr><th>License Key</th><th>Pemilik &amp; Pasangan</th><th>Masa Berlaku</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.licenses.map((l) => `
                  <tr>
                    <td class="admin-code fw-600 text-brown">${e(l.license_key)}</td>
                    <td><div>${e(l.family_name || l.owner_email || 'Keluarga')}</div>${l.member_usernames ? `<div class="text-xs text-muted">${e(l.member_usernames)}</div>` : (l.spouse_email ? `<div class="text-xs text-olive">Pasangan: ${e(l.spouse_email)}</div>` : '')}</td>
                    <td><span class="badge badge-olive">Lifetime</span><div class="text-xs text-muted">${l.expires_at ? e(l.expires_at) : 'Tanpa kedaluwarsa'}</div></td>
                    <td>${statusBadge(l.status)}</td>
                    <td>
                      <div style="display:flex; gap: 6px; flex-wrap: wrap;">
                        ${l.status !== 'active' ? `<button type="button" class="btn btn-olive btn-sm" data-lic-status="${e(l.id)}" data-next="active">Aktifkan</button>` : ''}
                        ${l.status === 'active' ? `<button type="button" class="btn btn-secondary btn-sm" data-lic-status="${e(l.id)}" data-next="suspended">Suspend</button>` : ''}
                        ${l.status !== 'revoked' ? `<button type="button" class="btn btn-danger btn-sm" data-lic-status="${e(l.id)}" data-next="revoked">Revoke</button>` : ''}
                        <button type="button" class="btn btn-ghost btn-sm" data-lic-history="${e(l.id)}">Riwayat</button>
                      </div>
                    </td>
                  </tr>`).join('') || '<tr><td colspan="5" class="text-muted">Tidak ada lisensi ditemukan.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    if (state.tab === 'orders') {
      return `
        ${Finmate.UI.renderPageHeader('Purchase Management', 'Verifikasi pembayaran manual untuk mengaktifkan Lifetime License tanpa duplikasi.', '<button type="button" class="btn btn-primary btn-sm" id="btn-new-order">+ Catat Pesanan</button>')}
        <div class="card">
          <div class="filter-bar">
            <input class="form-control" id="adm-search" type="search" value="${e(state.search)}" placeholder="Cari nomor pesanan atau email..." style="max-width: 280px;" />
            <div class="filter-controls">
              <select class="form-control" id="adm-status-filter">
                <option value="">Semua Status</option>
                ${['pending', 'paid', 'cancelled'].map((s) => `<option value="${s}" ${state.statusFilter === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-adm-search">Terapkan</button>
            </div>
          </div>
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead><tr><th>No. Pesanan</th><th>Pembeli</th><th>Nominal</th><th>Status</th><th>Lisensi</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.orders.map((o) => `
                  <tr>
                    <td class="admin-code fw-600 text-brown">${e(o.order_code)}</td>
                    <td><div>${e(o.buyer_name || '—')}</div><div class="text-xs text-muted">${e(o.buyer_email)}</div></td>
                    <td class="fw-600">${e(Calc.formatIDR(o.amount_idr))}</td>
                    <td>${statusBadge(o.payment_status)}</td>
                    <td class="admin-code text-xs">${e(o.license_key || '—')}</td>
                    <td>
                      <div style="display:flex; gap: 6px;">
                        ${o.payment_status === 'pending' ? `<button type="button" class="btn btn-olive btn-sm" data-verify-order="${e(o.id)}">Verifikasi &amp; Aktifkan</button>` : ''}
                        ${o.payment_status === 'pending' ? `<button type="button" class="btn btn-danger btn-sm" data-cancel-order="${e(o.id)}">Batalkan</button>` : ''}
                      </div>
                    </td>
                  </tr>`).join('') || '<tr><td colspan="6" class="text-muted">Belum ada pesanan pembelian.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    if (state.tab === 'families') {
      return `
        ${Finmate.UI.renderPageHeader('Family Management', 'Daftar seluruh workspace keluarga beserta pemilik, pasangan, dan status lisensinya.')}
        <div class="card">
          <div class="filter-bar">
            <input class="form-control" id="adm-search" type="search" value="${e(state.search)}" placeholder="Cari nama keluarga atau email..." style="max-width: 300px;" />
            <button type="button" class="btn btn-secondary btn-sm" id="btn-adm-search">Cari</button>
          </div>
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead><tr><th>Nama Keluarga</th><th>Pemilik</th><th>Pasangan</th><th>Anggota</th><th>Lisensi</th><th>Pembaruan</th></tr></thead>
              <tbody>
                ${state.families.map((f) => `
                  <tr>
                    <td class="fw-600 text-brown">${e(f.family_name)}</td>
                    <td class="text-xs">${e(f.owner_email || '—')}</td>
                    <td class="text-xs">${e(f.spouse_email || 'Belum diundang')}</td>
                    <td><span class="badge badge-olive">${f.member_count}/2</span></td>
                    <td>${statusBadge(f.license_status)}</td>
                    <td class="text-xs text-muted">${e(Finmate.Helpers.formatRelativeTime(f.updated_at))}</td>
                  </tr>`).join('') || '<tr><td colspan="6" class="text-muted">Belum ada workspace keluarga.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    return `
      ${Finmate.UI.renderPageHeader('Audit Logs', 'Riwayat aktivitas keamanan, perubahan lisensi, dan verifikasi pembayaran.', '<button type="button" class="btn btn-secondary btn-sm" id="btn-admin-refresh">Refresh</button>')}
      <div class="card">
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead><tr><th>Waktu</th><th>Aktor</th><th>Aksi</th><th>Detail</th></tr></thead>
            <tbody>
              ${state.logs.map((lg) => `
                <tr>
                  <td class="text-xs text-muted">${e(Finmate.Helpers.formatDateID(lg.created_at))}</td>
                  <td class="text-xs fw-600">${e(lg.actor_email || 'System')}</td>
                  <td><span class="badge">${e(lg.action)}</span></td>
                  <td class="admin-code text-xs text-muted">${e(JSON.stringify(lg.metadata || {}))}</td>
                </tr>`).join('') || '<tr><td colspan="4" class="text-muted">Belum ada audit log.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function render() {
    const root = document.getElementById('admin-app');
    if (!root) return;

    if (!state.user) {
      root.innerHTML = renderLogin();
      bindLoginEvents(root);
      return;
    }

    const navItems = [
      { id: 'dashboard', label: 'Dashboard', icon: 'home' },
      { id: 'users', label: 'Users', icon: 'users' },
      { id: 'licenses', label: 'Licenses', icon: 'sparkles' },
      { id: 'orders', label: 'Purchase Orders', icon: 'wallet' },
      { id: 'families', label: 'Families', icon: 'building' },
      { id: 'audit', label: 'Audit Logs', icon: 'clipboard' }
    ];

    root.innerHTML = `
      <div class="app-shell">
        <header class="mobile-header">
          <button type="button" class="mobile-menu-btn" id="btn-adm-drawer">${Finmate.UI.icon('menu', 19)}</button>
          <div class="brand-mark" style="gap:8px;">${Finmate.UI.renderLogo(30)}<span class="brand-name" style="font-size:1rem;">FINMATE ADMIN</span></div>
          <span class="badge badge-olive">Admin</span>
        </header>
        <div class="sidebar-backdrop ${state.drawerOpen ? 'is-open' : ''}" id="adm-backdrop"></div>
        <aside class="sidebar ${state.drawerOpen ? 'is-open' : ''}">
          <div class="sidebar-brand">
            <div class="brand-mark">
              ${Finmate.UI.renderLogo(40)}
              <div>
                <div class="brand-name">FINMATE</div>
                <div class="brand-tagline" style="color: var(--color-gold); font-weight: 600;">Admin Panel · @aleriska</div>
              </div>
            </div>
          </div>
          <nav class="sidebar-nav">
            ${navItems.map((n) => `
              <button type="button" class="nav-item ${state.tab === n.id ? 'is-active' : ''}" data-adm-tab="${n.id}">
                ${Finmate.UI.icon(n.icon, 17)}<span>${e(n.label)}</span>
              </button>`).join('')}
          </nav>
          <div class="sidebar-footer">
            <div class="text-xs fw-600 text-brown" style="margin-bottom: 2px;">${e(state.user.displayName || 'Admin')}</div>
            <div class="text-xs text-muted" style="margin-bottom: 10px;">${e(state.user.email)}</div>
            <button type="button" class="btn btn-danger btn-sm btn-block" id="btn-adm-logout">Logout Admin</button>
          </div>
        </aside>
        <main class="main-content">
          <div class="content-container">${renderMainContent()}</div>
        </main>
      </div>
    `;
    bindMainEvents(root);
  }

  function bindLoginEvents(root) {
    const form = root.querySelector('#admin-login-form');
    if (!form) return;
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      if (!saveApiUrl(fd.get('apiUrl'))) {
        state.error = 'URL Backend harus diawali https:// atau http://';
        render();
        return;
      }
      state.loading = true;
      state.error = '';
      render();

      const res = await api('POST', '/api/auth/login', { username: fd.get('username'), password: fd.get('password') });
      state.loading = false;
      if (!res.ok) {
        state.error = res.error;
        render();
        return;
      }
      if (!res.user || res.user.accountRole !== 'admin') {
        await api('POST', '/api/auth/logout');
        state.error = 'Akses ditolak: akun ini bukan Admin FINMATE.';
        render();
        return;
      }
      state.user = res.user;
      loadCurrentTab();
    });
  }

  function bindMainEvents(root) {
    root.querySelectorAll('[data-adm-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tab = btn.getAttribute('data-adm-tab');
        state.search = '';
        state.statusFilter = '';
        state.drawerOpen = false;
        loadCurrentTab();
      });
    });

    const drawerBtn = root.querySelector('#btn-adm-drawer');
    if (drawerBtn) drawerBtn.addEventListener('click', () => { state.drawerOpen = !state.drawerOpen; render(); });
    const backdrop = root.querySelector('#adm-backdrop');
    if (backdrop) backdrop.addEventListener('click', () => { state.drawerOpen = false; render(); });

    const refreshBtn = root.querySelector('#btn-admin-refresh');
    if (refreshBtn) refreshBtn.addEventListener('click', loadCurrentTab);

    const searchBtn = root.querySelector('#btn-adm-search');
    const searchInput = root.querySelector('#adm-search');
    const statusSel = root.querySelector('#adm-status-filter');
    if (searchBtn) {
      searchBtn.addEventListener('click', () => {
        if (searchInput) state.search = searchInput.value;
        if (statusSel) state.statusFilter = statusSel.value;
        loadCurrentTab();
      });
    }

    root.querySelectorAll('[data-lic-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-lic-status');
        const next = btn.getAttribute('data-next');
        const res = await api('PATCH', `/api/admin/licenses/${id}/status`, { status: next });
        if (!res.ok) { Finmate.Helpers.showToast(res.error, 'danger'); return; }
        Finmate.Helpers.showToast(`Status lisensi diubah ke ${next}.`, 'success');
        loadCurrentTab();
      });
    });

    root.querySelectorAll('[data-lic-history]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-lic-history');
        const res = await api('GET', `/api/admin/licenses/${id}/history`);
        if (!res.ok) { Finmate.Helpers.showToast(res.error, 'danger'); return; }
        const items = res.history || [];
        Finmate.UI.openModal({
          title: 'Riwayat Perubahan Status Lisensi',
          bodyHtml: items.length
            ? `<div class="list-stack">${items.map((h) => `<div class="list-row"><div><div class="list-row-title">${e(h.action)} → ${e((h.metadata && h.metadata.status) || 'verified')}</div><div class="list-row-sub">${e(h.actor_email || 'Admin')} · ${e(Finmate.Helpers.formatDateID(h.created_at))}</div></div></div>`).join('')}</div>`
            : '<p class="text-sm text-muted">Belum ada riwayat perubahan tercatat.</p>',
          footerHtml: '<button type="button" class="btn btn-secondary" data-modal-close>Tutup</button>'
        });
      });
    });

    const newOrderBtn = root.querySelector('#btn-new-order');
    if (newOrderBtn) {
      newOrderBtn.addEventListener('click', () => {
        Finmate.UI.openModal({
          title: 'Catat Pesanan Pembelian Baru',
          bodyHtml: `
            <form id="adm-order-form" class="list-stack" novalidate>
              <div class="form-group"><label class="form-label">Email Pembeli</label><input class="form-control" name="buyerEmail" type="email" required /></div>
              <div class="form-group"><label class="form-label">Nama Pembeli</label><input class="form-control" name="buyerName" type="text" /></div>
              <div class="form-grid">
                <div class="form-group"><label class="form-label">Nominal (Rp)</label><input class="form-control" name="amountIdr" type="number" min="0" value="199000" /></div>
                <div class="form-group"><label class="form-label">No. Pesanan (Opsional)</label><input class="form-control" name="orderCode" type="text" placeholder="Otomatis jika kosong" /></div>
              </div>
              <div class="form-group"><label class="form-label">Catatan</label><input class="form-control" name="notes" type="text" placeholder="Transfer BCA / QRIS" /></div>
            </form>
          `,
          footerHtml: '<button type="button" class="btn btn-secondary" data-modal-close>Batal</button><button type="submit" form="adm-order-form" class="btn btn-primary">Simpan Pesanan</button>',
          onMount: (modalRoot, close) => {
            modalRoot.querySelector('#adm-order-form').addEventListener('submit', async (ev) => {
              ev.preventDefault();
              const fd = new FormData(ev.target);
              const res = await api('POST', '/api/admin/orders', {
                buyerEmail: fd.get('buyerEmail'),
                buyerName: fd.get('buyerName'),
                amountIdr: Number(fd.get('amountIdr') || 0),
                orderCode: fd.get('orderCode'),
                notes: fd.get('notes')
              });
              if (!res.ok) { Finmate.Helpers.showToast(res.error, 'danger'); return; }
              close();
              Finmate.Helpers.showToast('Pesanan dicatat.', 'success');
              loadCurrentTab();
            });
          }
        });
      });
    }

    root.querySelectorAll('[data-verify-order]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-verify-order');
        const res = await api('POST', `/api/admin/orders/${id}/verify`);
        if (!res.ok) { Finmate.Helpers.showToast(res.error, 'danger'); return; }
        Finmate.Helpers.showToast('Pembayaran diverifikasi & Lifetime License diaktifkan!', 'success');
        loadCurrentTab();
      });
    });

    root.querySelectorAll('[data-cancel-order]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-cancel-order');
        const res = await api('PATCH', `/api/admin/orders/${id}/cancel`);
        if (!res.ok) { Finmate.Helpers.showToast(res.error, 'danger'); return; }
        Finmate.Helpers.showToast('Pesanan dibatalkan.');
        loadCurrentTab();
      });
    });

    root.querySelectorAll('[data-reset-user]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const uid = btn.getAttribute('data-reset-user');
        const uname = btn.getAttribute('data-reset-name');
        Finmate.UI.openModal({
          title: `Reset Password — ${uname}`,
          bodyHtml: `
            <form id="adm-reset-pw-form" class="list-stack" novalidate>
              <p class="text-xs text-muted">Password baru akan langsung di-hash (scrypt) dan seluruh sesi login lama akun ini dicabut otomatis.</p>
              <div class="form-group">
                <label class="form-label">Password Sementara Baru</label>
                <input class="form-control" name="newPassword" type="password" placeholder="Min. 8 karakter + huruf & angka" required />
              </div>
            </form>
          `,
          footerHtml: '<button type="button" class="btn btn-secondary" data-modal-close>Batal</button><button type="submit" form="adm-reset-pw-form" class="btn btn-primary">Simpan Password Baru</button>',
          onMount: (modalRoot, close) => {
            modalRoot.querySelector('#adm-reset-pw-form').addEventListener('submit', async (ev) => {
              ev.preventDefault();
              const fd = new FormData(ev.target);
              const res = await api('POST', `/api/admin/users/${uid}/reset-password`, { newPassword: fd.get('newPassword') });
              if (!res.ok) { Finmate.Helpers.showToast(res.error, 'danger'); return; }
              close();
              Finmate.Helpers.showToast(res.message || 'Password berhasil direset.', 'success');
            });
          }
        });
      });
    });

    const logoutBtn = root.querySelector('#btn-adm-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        await api('POST', '/api/auth/logout');
        state.user = null;
        state.csrfToken = '';
        render();
      });
    }
  }

  async function boot() {
    state.apiUrl = getApiUrl();
    const me = await api('GET', '/api/auth/me');
    if (me.ok && me.user && me.user.accountRole === 'admin') {
      state.user = me.user;
      await loadCurrentTab();
      return;
    }
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
