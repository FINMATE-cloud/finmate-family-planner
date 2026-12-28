/* ==========================================================================
   FINMATE – Hash SPA Router & 12-Menu Navigation Registry
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});

  const ROUTES = [
    { id: 'dashboard', label: 'Dashboard', section: 'Utama', icon: 'home', phase: 1 },
    { id: 'family-identity', label: 'Family Identity', section: 'Utama', icon: 'users', phase: 1 },
    { id: 'vision-board', label: 'Vision Board', section: 'Perencanaan', icon: 'sparkles', phase: 2 },
    { id: 'family-goals', label: 'Family Goals', section: 'Perencanaan', icon: 'target', phase: 2 },
    { id: 'financial-planner', label: 'Financial Planner', section: 'Perencanaan', icon: 'wallet', phase: 2 },
    { id: 'house-vehicle', label: 'House & Vehicle', section: 'Aset & Masa Depan', icon: 'building', phase: 3 },
    { id: 'education-fund', label: 'Education Fund', section: 'Aset & Masa Depan', icon: 'book', phase: 3 },
    { id: 'worship-travel', label: 'Worship & Travel', section: 'Aset & Masa Depan', icon: 'compass', phase: 3 },
    { id: 'action-plan', label: 'Action Plan', section: 'Eksekusi & Review', icon: 'check', phase: 4 },
    { id: 'family-evaluation', label: 'Family Evaluation', section: 'Eksekusi & Review', icon: 'clipboard', phase: 4 },
    { id: 'export-center', label: 'Export Center', section: 'Sistem', icon: 'download', phase: 5 },
    { id: 'settings', label: 'Settings', section: 'Sistem', icon: 'settings', phase: 1 }
  ];

  const EXTRA_ROUTES = ['quick-planning'];
  const validIds = new Set(ROUTES.map(function (r) { return r.id; }).concat(EXTRA_ROUTES));

  function getRouteFromHash() {
    const raw = (global.location.hash || '').replace(/^#\/?/, '').trim();
    return validIds.has(raw) ? raw : 'dashboard';
  }

  function navigate(routeId) {
    const target = validIds.has(routeId) ? routeId : 'dashboard';
    if (global.location.hash !== '#/' + target) {
      global.location.hash = '#/' + target;
    } else {
      Finmate.Store.setRoute(target);
    }
  }

  function getRouteMeta(routeId) {
    return ROUTES.find(function (r) { return r.id === routeId; }) || ROUTES[0];
  }

  function init() {
    global.addEventListener('hashchange', function () {
      Finmate.Store.setRoute(getRouteFromHash());
    });
    Finmate.Store.setRoute(getRouteFromHash());
  }

  Finmate.Router = {
    ROUTES,
    navigate,
    getRouteMeta,
    getRouteFromHash,
    init
  };
})(window);
