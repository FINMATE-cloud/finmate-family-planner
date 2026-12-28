/* ==========================================================================
   FINMATE – Application Bootstrap
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});

  function renderApp() {
    const appRoot = document.getElementById('app');
    if (!appRoot) return;

    const state = Finmate.Store.state;

    // Unauthenticated -> Auth Screen
    if (!state.session || !state.workspace) {
      appRoot.innerHTML = Finmate.Views.Auth.render();
      Finmate.Views.Auth.bindEvents(appRoot, renderApp);
      return;
    }

    // Authenticated -> Shell + Active View
    let viewModule = null;
    let contentHtml = '';

    switch (state.currentRoute) {
      case 'dashboard':
        viewModule = Finmate.Views.Dashboard;
        contentHtml = viewModule.render(state);
        break;
      case 'family-identity':
        viewModule = Finmate.Views.FamilyIdentity;
        contentHtml = viewModule.render(state);
        break;
      case 'vision-board':
        viewModule = Finmate.Views.VisionBoard;
        contentHtml = viewModule.render(state);
        break;
      case 'family-goals':
        viewModule = Finmate.Views.FamilyGoals;
        contentHtml = viewModule.render(state);
        break;
      case 'financial-planner':
        viewModule = Finmate.Views.FinancialPlanner;
        contentHtml = viewModule.render(state);
        break;
      case 'house-vehicle':
        viewModule = Finmate.Views.HouseVehicle;
        contentHtml = viewModule.render(state);
        break;
      case 'education-fund':
        viewModule = Finmate.Views.EducationFund;
        contentHtml = viewModule.render(state);
        break;
      case 'worship-travel':
        viewModule = Finmate.Views.WorshipTravel;
        contentHtml = viewModule.render(state);
        break;
      case 'action-plan':
        viewModule = Finmate.Views.ActionPlan;
        contentHtml = viewModule.render(state);
        break;
      case 'family-evaluation':
        viewModule = Finmate.Views.FamilyEvaluation;
        contentHtml = viewModule.render(state);
        break;
      case 'quick-planning':
        viewModule = Finmate.Views.QuickPlanning;
        contentHtml = viewModule.render(state);
        break;
      case 'export-center':
        viewModule = Finmate.Views.ExportCenter;
        contentHtml = viewModule.render(state);
        break;
      case 'settings':
        viewModule = Finmate.Views.Settings;
        contentHtml = viewModule.render(state);
        break;
      default:
        contentHtml = Finmate.UI.renderPhasePlaceholder(
          Finmate.Router.getRouteMeta(state.currentRoute)
        );
        break;
    }

    appRoot.innerHTML = Finmate.Shell.render(state, contentHtml);
    Finmate.Shell.bindEvents(appRoot);

    if (viewModule && typeof viewModule.bindEvents === 'function') {
      const container = document.getElementById('view-container');
      if (container) viewModule.bindEvents(container, renderApp);
    }
  }

  function bootstrap() {
    Finmate.Store.initFromStorage();
    Finmate.Store.subscribe(renderApp);
    Finmate.Router.init();
    renderApp();

    if (Finmate.Store.initCloudSessionIfAvailable) {
      Finmate.Store.initCloudSessionIfAvailable();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
