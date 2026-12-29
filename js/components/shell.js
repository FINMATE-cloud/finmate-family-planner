/* ==========================================================================
   FINMATE – Application Shell (Desktop Sidebar, Mobile Drawer & Bottom Nav)
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;

  function renderSidebarNav(currentRoute) {
    let lastSection = '';
    return Finmate.Router.ROUTES.map(function (route) {
      let sectionHtml = '';
      if (route.section !== lastSection) {
        lastSection = route.section;
        sectionHtml = `<div class="nav-section-label">${e(route.section)}</div>`;
      }
      const active = route.id === currentRoute ? 'is-active' : '';
      const phaseBadge =
        route.phase > 5 ? `<span class="nav-phase-dot">F${route.phase}</span>` : '';
      return `
        ${sectionHtml}
        <button type="button" class="nav-item ${active}" data-nav="${e(route.id)}">
          ${Finmate.UI.icon(route.icon, 17)}
          <span>${e(route.label)}</span>
          ${phaseBadge}
        </button>
      `;
    }).join('');
  }

  function renderBottomNav(currentRoute) {
    const items = [
      { id: 'dashboard', label: 'Dashboard', icon: 'home' },
      { id: 'family-identity', label: 'Keluarga', icon: 'users' },
      { id: 'family-goals', label: 'Goals', icon: 'target' },
      { id: 'financial-planner', label: 'Keuangan', icon: 'wallet' },
      { id: 'settings', label: 'Pengaturan', icon: 'settings' }
    ];

    return items
      .map(function (item) {
        const active = item.id === currentRoute ? 'is-active' : '';
        return `
          <button type="button" class="bottom-nav-btn ${active}" data-nav="${e(item.id)}">
            ${Finmate.UI.icon(item.icon, 18)}
            <span>${e(item.label)}</span>
          </button>
        `;
      })
      .join('');
  }

  function renderSyncBadge(state) {
    const s = state.syncState || 'local';
    if (s === 'online') return '<span class="badge badge-success">Online · Cloud</span>';
    if (s === 'syncing') return '<span class="badge badge-warning">Syncing...</span>';
    if (s === 'offline') return '<span class="badge badge-danger">Offline</span>';
    if (s === 'conflict') return '<button type="button" class="badge badge-danger" style="border:none;" data-open-conflict>Konflik Data · Atasi</button>';
    if (s === 'error') return '<button type="button" class="badge badge-danger" style="border:none;" data-retry-sync>Gagal Sync · Coba Lagi</button>';
    return '<span class="badge">Mode Lokal</span>';
  }

  function render(state, contentHtml) {
    const ws = state.workspace;
    const session = state.session;
    const fi = (ws && ws.familyIdentity) || {};
    const familyName = fi.familyName || 'Keluarga Kami';
    const actorName = Finmate.Store.getActiveActorName();
    const drawerOpen = state.mobileDrawerOpen ? 'is-open' : '';
    const isCloud = Finmate.Store.isCloudSession();
    const syncBadge = renderSyncBadge(state);

    const conflictBanner = state.syncState === 'conflict'
      ? `<div class="notice notice-warning" style="margin-bottom: var(--space-5); justify-content: space-between; align-items: center; flex-wrap: wrap;">
           <div><strong>Konflik Sinkronisasi Terdeteksi:</strong> Pasangan Anda baru saja memperbarui data di cloud. Pilih versi yang ingin dipertahankan agar tidak ada data yang tertimpa diam-diam.</div>
           <button type="button" class="btn btn-primary btn-sm" data-open-conflict>Selesaikan Konflik</button>
         </div>`
      : '';

    return `
      <div class="app-shell">
        <header class="mobile-header">
          <button type="button" class="mobile-menu-btn" data-toggle-drawer aria-label="Buka menu">
            ${Finmate.UI.icon('menu', 19)}
          </button>
          <div class="brand-mark" style="gap: 8px;">
            ${Finmate.UI.renderLogo(32)}
            <div>
              <div class="brand-name" style="line-height:1.1; font-size: 1rem;">FINMATE</div>
              <div class="brand-tagline" style="font-size:0.6rem;">Family Goal Planner by @aleriska</div>
            </div>
          </div>
          ${syncBadge}
        </header>

        <div class="sidebar-backdrop ${drawerOpen}" data-close-drawer></div>

        <aside class="sidebar ${drawerOpen}" aria-label="Navigasi utama">
          <div class="sidebar-brand">
            <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:8px;">
              <div class="brand-mark" style="min-width:0;">
                ${Finmate.UI.renderLogo(40)}
                <div style="min-width:0;">
                  <div class="brand-name">FINMATE</div>
                  <div class="brand-tagline">Family Goal Planner</div>
                  <div class="brand-tagline" style="color: var(--color-gold-dark); font-weight: 600;">by @aleriska</div>
                </div>
              </div>
              <button type="button" class="sidebar-close-btn" data-close-drawer aria-label="Tutup menu">✕</button>
            </div>
            <div style="margin-top: 10px;">${syncBadge}</div>
          </div>

          <div class="sidebar-search-wrap">
            <input type="search" class="sidebar-search-input" id="sidebar-menu-search" placeholder="Cari menu cepat... (mis. Goals, PDF)" aria-label="Cari menu navigasi" />
          </div>

          <nav class="sidebar-nav" id="sidebar-nav-list">
            ${renderSidebarNav(state.currentRoute)}
          </nav>

          <div class="sidebar-footer">
            <div class="theme-switcher" role="group" aria-label="Pilih tema tampilan">
              ${['light', 'dark', 'warm'].map(function (t) {
                const label = t === 'light' ? 'Light' : (t === 'dark' ? 'Dark' : 'Warm');
                const active = (Finmate.UI.getTheme() === t) ? 'is-active' : '';
                return `<button type="button" class="theme-btn ${active}" data-set-theme="${t}">${label}</button>`;
              }).join('')}
            </div>
            <div class="workspace-pill">
              <div class="workspace-avatar">${e(Finmate.Helpers.getInitials(familyName))}</div>
              <div class="workspace-meta">
                <div class="workspace-name">${e(familyName)}</div>
                <div class="workspace-member">${e(actorName)}${session.isDemo ? ' · Demo' : ''}</div>
              </div>
            </div>
            <div style="display:flex; gap:8px;">
              ${
                !isCloud
                  ? `<button type="button" class="btn btn-secondary btn-sm" style="flex:1;" data-switch-role>
                       Ganti ke ${session.role === 'suami' ? 'Istri' : 'Suami'}
                     </button>`
                  : `<button type="button" class="btn btn-secondary btn-sm" style="flex:1;" data-nav="settings">
                       Kolaborasi Pasangan
                     </button>`
              }
              <button type="button" class="btn btn-ghost btn-sm" data-logout title="Keluar">
                ${Finmate.UI.icon('logout', 16)}
              </button>
            </div>
          </div>
        </aside>

        <main class="main-content">
          <div class="content-container" id="view-container">
            ${conflictBanner}
            ${contentHtml}
          </div>
        </main>

        <nav class="mobile-bottom-nav" aria-label="Navigasi cepat mobile">
          <div class="mobile-bottom-nav-inner">
            ${renderBottomNav(state.currentRoute)}
          </div>
        </nav>
      </div>
    `;
  }

  function openConflictModal() {
    const info = Finmate.Store.state.conflictInfo;
    if (!info) return;
    Finmate.UI.openModal({
      title: 'Selesaikan Konflik Sinkronisasi',
      bodyHtml: `
        <div class="list-stack">
          <p class="text-sm">Data di cloud diperbarui ke <strong>Revisi #${info.serverRevision}</strong> oleh pasangan Anda saat Anda memiliki perubahan lokal yang belum tersinkron.</p>
          <p class="text-xs text-muted">Pembaruan terakhir cloud: ${e(Finmate.Helpers.formatRelativeTime(info.updatedAt))}</p>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="btn-resolve-local">Pertahankan Perubahan Saya</button>
        <button type="button" class="btn btn-primary" id="btn-resolve-server">Gunakan Versi Terbaru Cloud</button>
      `,
      onMount: function (modalRoot, close) {
        modalRoot.querySelector('#btn-resolve-server').addEventListener('click', function () {
          Finmate.Store.resolveConflict('server');
          close();
        });
        modalRoot.querySelector('#btn-resolve-local').addEventListener('click', function () {
          Finmate.Store.resolveConflict('local');
          close();
        });
      }
    });
  }

  function bindEvents(rootEl) {
    rootEl.querySelectorAll('[data-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Finmate.Router.navigate(btn.getAttribute('data-nav'));
      });
    });

    rootEl.querySelectorAll('[data-set-theme]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const theme = btn.getAttribute('data-set-theme');
        Finmate.UI.setTheme(theme);
      });
    });

    rootEl.querySelectorAll('[data-open-conflict]').forEach(function (btn) {
      btn.addEventListener('click', openConflictModal);
    });

    rootEl.querySelectorAll('[data-retry-sync]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Finmate.Store.flushCloudSync();
      });
    });

    const menuSearch = rootEl.querySelector('#sidebar-menu-search');
    if (menuSearch) {
      menuSearch.addEventListener('input', function () {
        const q = String(menuSearch.value || '').trim().toLowerCase();
        rootEl.querySelectorAll('#sidebar-nav-list .nav-item').forEach(function (item) {
          const txt = (item.textContent || '').toLowerCase();
          item.style.display = !q || txt.includes(q) ? '' : 'none';
        });
      });
    }

    const toggleBtn = rootEl.querySelector('[data-toggle-drawer]');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        Finmate.Store.toggleMobileDrawer();
      });
    }

    rootEl.querySelectorAll('[data-close-drawer]').forEach(function (el) {
      el.addEventListener('click', function () {
        Finmate.Store.toggleMobileDrawer(false);
      });
    });

    if (typeof document !== 'undefined' && document.body) {
      document.body.style.overflow = Finmate.Store.state.mobileDrawerOpen ? 'hidden' : '';
    }

    const switchBtn = rootEl.querySelector('[data-switch-role]');
    if (switchBtn) {
      switchBtn.addEventListener('click', function () {
        const nextRole = Finmate.Store.state.session.role === 'suami' ? 'istri' : 'suami';
        Finmate.Store.switchRole(nextRole);
        Finmate.Helpers.showToast(
          'Mode aktif beralih ke ' + (nextRole === 'istri' ? 'Istri' : 'Suami') + '.',
          'success'
        );
      });
    }

    const logoutBtn = rootEl.querySelector('[data-logout]');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        Finmate.Store.logout();
        Finmate.Helpers.showToast('Anda telah keluar dari workspace keluarga.');
      });
    }
  }

  Finmate.Shell = {
    render,
    bindEvents
  };
})(window);
