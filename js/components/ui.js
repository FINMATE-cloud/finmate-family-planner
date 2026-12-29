/* ==========================================================================
   FINMATE – Reusable UI Components & Crisp SVG Icons
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;

  const ICONS = {
    home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    wallet: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M16 12h.01"/><path d="M2 9h20"/>',
    building: '<path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-5h6v5"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    compass: '<circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    check: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    clipboard: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>'
  };

  function renderLogo(size) {
    const s = size || 40;
    return `<svg width="${s}" height="${s}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Logo FINMATE" style="flex-shrink:0; display:block; filter: drop-shadow(0 3px 8px rgba(40,31,25,0.16));">
      <defs>
        <linearGradient id="fmBg_${s}" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#4D3D31"/>
          <stop offset="55%" stop-color="#352921"/>
          <stop offset="100%" stop-color="#221A14"/>
        </linearGradient>
        <linearGradient id="fmGold_${s}" x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#EBD3A5"/>
          <stop offset="50%" stop-color="#C8A265"/>
          <stop offset="100%" stop-color="#A68047"/>
        </linearGradient>
        <linearGradient id="fmLeaf_${s}" x1="34" y1="22" x2="48" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#B2BE99"/>
          <stop offset="100%" stop-color="#7A8466"/>
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#fmBg_${s})"/>
      <rect x="3.2" y="3.2" width="57.6" height="57.6" rx="14.8" stroke="url(#fmGold_${s})" stroke-width="1.4" stroke-opacity="0.75"/>
      <rect x="6.5" y="6.5" width="51" height="51" rx="11.5" stroke="url(#fmGold_${s})" stroke-width="0.6" stroke-opacity="0.35"/>
      <path d="M16 28.5L32 15.5L48 28.5" stroke="url(#fmGold_${s})" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M23 47V28.5H39.5" stroke="#FBF9F4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M23 37.5H34.5" stroke="url(#fmGold_${s})" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M36 46.5C36 40.5 40.2 35.5 46.5 34.5C46 41.2 42 46 36 46.5Z" fill="url(#fmLeaf_${s})"/>
      <path d="M36 46.5C39 42.8 42.2 39.2 45.2 36.2" stroke="#FBF9F4" stroke-width="1" stroke-linecap="round" stroke-opacity="0.75"/>
      <circle cx="32" cy="11.5" r="1.4" fill="#EBD3A5"/>
    </svg>`;
  }

  function icon(name, size) {
    const s = size || 18;
    const body = ICONS[name] || ICONS.sparkles;
    return `<svg class="nav-icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  const THEME_KEY = 'finmate_theme_v1';
  const ROUTE_HEADER_IMAGES = {
    'family-identity': 'assets/cover-finmate.jpg',
    'vision-board': 'assets/vision-vehicle.jpg',
    'family-goals': 'assets/header-goals.jpg',
    'financial-planner': 'assets/vision-freedom.jpg',
    'house-vehicle': 'assets/visual-home-asset.jpg',
    'education-fund': 'assets/visual-education.jpg',
    'worship-travel': 'assets/visual-worship-travel.jpg',
    'action-plan': 'assets/header-action-plan.jpg',
    'family-evaluation': 'assets/vision-health.jpg',
    'export-center': 'assets/header-goals.jpg',
    'quick-planning': 'assets/header-action-plan.jpg',
    'settings': 'assets/header-settings.jpg'
  };

  function getTheme() {
    try {
      const saved = global.localStorage && global.localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'warm' || saved === 'light') return saved;
    } catch (_) {}
    return 'light';
  }

  function setTheme(theme) {
    const valid = theme === 'dark' || theme === 'warm' ? theme : 'light';
    try {
      if (global.document && global.document.documentElement) {
        global.document.documentElement.setAttribute('data-theme', valid);
      }
      if (global.localStorage) {
        global.localStorage.setItem(THEME_KEY, valid);
      }
    } catch (_) {}
    // Keep active state synced across sidebar & settings cards
    if (global.document) {
      global.document.querySelectorAll('[data-set-theme]').forEach(function (btn) {
        btn.classList.toggle('is-active', btn.getAttribute('data-set-theme') === valid);
      });
    }
    return valid;
  }

  function renderPageHeader(title, subtitle, actionsHtml, imageUrl) {
    let mediaUrl = imageUrl;
    if (mediaUrl === undefined && Finmate.Store && Finmate.Store.state) {
      mediaUrl = ROUTE_HEADER_IMAGES[Finmate.Store.state.currentRoute] || '';
    }
    if (mediaUrl) {
      return `
        <div class="page-header-visual">
          <div class="page-header-body">
            <h1 class="page-title">${e(title)}</h1>
            ${subtitle ? `<p class="page-subtitle">${e(subtitle)}</p>` : ''}
            ${actionsHtml ? `<div class="page-actions">${actionsHtml}</div>` : ''}
          </div>
          <div class="page-header-media" aria-hidden="true">
            <img src="${e(mediaUrl)}" alt="" loading="lazy" />
          </div>
        </div>
      `;
    }
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">${e(title)}</h1>
          ${subtitle ? `<p class="page-subtitle">${e(subtitle)}</p>` : ''}
        </div>
        ${actionsHtml ? `<div class="page-actions">${actionsHtml}</div>` : ''}
      </div>
    `;
  }

  function renderKpiCard(opts) {
    const toneClass = opts.tone ? ' tone-' + e(opts.tone) : '';
    return `
      <div class="kpi-card${toneClass}">
        <div class="kpi-top">
          <span class="kpi-label">${e(opts.label)}</span>
          <span class="kpi-icon">${icon(opts.icon || 'target', 18)}</span>
        </div>
        <div class="kpi-value">${e(opts.value)}</div>
        ${opts.meta ? `<div class="kpi-meta">${e(opts.meta)}</div>` : ''}
        ${typeof opts.progress === 'number' ? renderProgressBar(opts.progress) : ''}
      </div>
    `;
  }

  function renderProgressRing(percent, size, darkSurface) {
    const s = size || 88;
    const clamped = Math.min(100, Math.max(0, Number(percent) || 0));
    const r = 34;
    const circ = 2 * Math.PI * r;
    const offset = circ - (clamped / 100) * circ;
    const trackColor = darkSurface ? 'rgba(255,255,255,0.18)' : 'var(--color-border-strong)';
    const textColor = darkSurface ? '#FFFFFF' : 'var(--color-brown)';
    return `
      <svg width="${s}" height="${s}" viewBox="0 0 84 84" aria-label="Progress ${clamped}%" style="flex-shrink:0; display:block;">
        <defs>
          <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#D7BC82"/>
            <stop offset="100%" stop-color="#9EB58E"/>
          </linearGradient>
        </defs>
        <circle cx="42" cy="42" r="${r}" fill="none" stroke="${trackColor}" stroke-width="7"/>
        <circle cx="42" cy="42" r="${r}" fill="none" stroke="url(#ringGrad)" stroke-width="7" stroke-linecap="round"
          stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
          transform="rotate(-90 42 42)" style="transition: stroke-dashoffset 450ms ease;"/>
        <text x="42" y="47" text-anchor="middle" font-family="Inter, -apple-system, sans-serif" font-size="16" font-weight="700" fill="${textColor}">${clamped}%</text>
      </svg>
    `;
  }

  function renderProgressBar(percent, large) {
    const clamped = Math.min(100, Math.max(0, Number(percent) || 0));
    return `
      <div class="progress-track ${large ? 'lg' : ''}" role="progressbar" aria-valuenow="${clamped}" aria-valuemin="0" aria-valuemax="100">
        <div class="progress-fill" style="width: ${clamped}%"></div>
      </div>
    `;
  }

  function renderEmptyState(opts) {
    return `
      <div class="empty-state">
        <div class="empty-state-icon">${icon(opts.icon || 'sparkles', 20)}</div>
        <div class="empty-state-title">${e(opts.title)}</div>
        <p class="empty-state-desc">${e(opts.description)}</p>
        ${opts.actionHtml || ''}
      </div>
    `;
  }

  function renderPhasePlaceholder(routeMeta) {
    return `
      ${renderPageHeader(routeMeta.label, 'Modul terstruktur dalam roadmap pengembangan bertahap FINMATE.')}
      <div class="card">
        ${renderEmptyState({
          icon: routeMeta.icon,
          title: `Modul ${routeMeta.label} – Fase ${routeMeta.phase}`,
          description:
            'Struktur data dan navigasi modul ini telah siap. Fitur penuh akan diaktifkan pada Fase ' +
            routeMeta.phase +
            ' agar setiap bagian teruji dengan rapi.',
          actionHtml:
            '<button type="button" class="btn btn-primary" data-nav="dashboard">Kembali ke Dashboard</button>'
        })}
      </div>
    `;
  }

  function openModal(opts) {
    const root = document.getElementById('modal-root');
    if (!root) return;

    root.innerHTML = `
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-header">
          <h3 id="modal-title">${e(opts.title || '')}</h3>
          <button type="button" class="btn btn-ghost btn-sm" data-modal-close aria-label="Tutup">✕</button>
        </div>
        <div class="modal-body">${opts.bodyHtml || ''}</div>
        ${opts.footerHtml ? `<div class="modal-footer">${opts.footerHtml}</div>` : ''}
      </div>
    `;
    root.classList.add('is-open');
    root.setAttribute('aria-hidden', 'false');

    const onKeyDown = function (ev) {
      if (ev.key === 'Escape') close();
    };

    const close = function () {
      root.classList.remove('is-open');
      root.setAttribute('aria-hidden', 'true');
      root.innerHTML = '';
      if (typeof document !== 'undefined') {
        document.removeEventListener('keydown', onKeyDown);
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('keydown', onKeyDown);
    }

    root.onclick = function (ev) {
      if (ev.target === root || ev.target.closest('[data-modal-close]')) {
        close();
      }
    };

    if (typeof opts.onMount === 'function') {
      opts.onMount(root, close);
    }

    return close;
  }

  Finmate.UI = {
    getTheme,
    setTheme,
    renderLogo,
    icon,
    renderPageHeader,
    renderKpiCard,
    renderProgressRing,
    renderProgressBar,
    renderEmptyState,
    renderPhasePlaceholder,
    openModal
  };
})(window);
