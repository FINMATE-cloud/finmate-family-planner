/* ==========================================================================
   FINMATE – Reactive Application Store (Local + Cloud Sync & Conflict Engine)
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});

  const listeners = new Set();
  let syncTimer = null;

  const state = {
    session: null,           // { mode: 'local'|'api'|'cloud', workspaceId, email, role: 'suami'|'istri', userId?, isOwner?, isDemo? }
    workspace: null,
    cloudUser: null,         // Authenticated user without workspace or with pending license
    cloudLicense: null,      // Active or pending license info for API mode
    cloudMembers: [],        // [{ user_id, role, display_name, email? }]
    cloudRevision: 1,
    syncState: 'local',      // 'local' | 'online' | 'offline' | 'syncing' | 'conflict' | 'error'
    lastSyncedAt: null,
    pendingSync: false,
    conflictInfo: null,      // { serverRevision, serverData, updatedAt }
    currentRoute: 'dashboard',
    mobileDrawerOpen: false
  };

  function notify() {
    listeners.forEach(function (fn) {
      try {
        fn(state);
      } catch (err) {
        console.error('[FINMATE Store] Listener error:', err);
      }
    });
  }

  function subscribe(fn) {
    listeners.add(fn);
    return function () {
      listeners.delete(fn);
    };
  }

  function isCloudSession() {
    return Boolean(state.session && (state.session.mode === 'api' || state.session.mode === 'cloud'));
  }

  function isApiSession() {
    return Boolean(state.session && state.session.mode === 'api');
  }

  function initFromStorage() {
    const session = Finmate.Storage.getSession();
    if (session && session.workspaceId) {
      const ws = Finmate.Storage.getWorkspace(session.workspaceId);
      if (ws) {
        state.session = Object.assign({ mode: 'local' }, session);
        state.workspace = ws;
        const isCloudMode = state.session.mode === 'cloud' || state.session.mode === 'api';
        state.syncState = isCloudMode
          ? (typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online')
          : 'local';
        return true;
      }
      Finmate.Storage.logout();
    }
    state.session = null;
    state.workspace = null;
    state.syncState = 'local';
    return false;
  }

  async function initCloudSessionIfAvailable() {
    // 1. Prefer FINMATE Express + Neon Backend API when configured
    if (Finmate.Api && Finmate.Api.isConfigured()) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (isApiSession()) {
          state.syncState = 'offline';
          notify();
        }
        return false;
      }
      const res = await Finmate.Api.fetchMyWorkspace();
      if (!res.ok) {
        if (isApiSession()) {
          state.syncState = res.offline ? 'offline' : (res.status === 401 ? 'local' : 'error');
          notify();
        }
        return false;
      }
      if (res.licenseInactive || !res.hasWorkspace) {
        state.cloudUser = res.user;
        state.cloudLicense = res.license || null;
        state.session = null;
        state.workspace = null;
        notify();
        return true;
      }
      activateApiWorkspace(res);
      return true;
    }

    // 2. Fallback to legacy Supabase adapter if configured
    if (!Finmate.Cloud || !Finmate.Cloud.isReady()) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (isCloudSession()) {
        state.syncState = 'offline';
        notify();
      }
      return false;
    }

    const authSession = await Finmate.Cloud.getAuthSession();
    if (!authSession) return false;

    const res = await Finmate.Cloud.fetchMyWorkspace();
    if (!res.ok) return false;

    if (!res.hasWorkspace) {
      state.cloudUser = res.user;
      state.session = null;
      state.workspace = null;
      notify();
      return true;
    }

    activateCloudWorkspace(res);
    return true;
  }

  function activateApiWorkspace(res) {
    const uiRole = Finmate.Api.mapRoleToUI(res.membership.role);
    const session = {
      mode: 'api',
      workspaceId: res.workspace.workspaceId,
      userId: res.user.id,
      email: res.user.email,
      role: uiRole,
      isOwner: Boolean(res.isOwner),
      displayName: res.membership.display_name || res.user.displayName || '',
      isDemo: false,
      signedInAt: new Date().toISOString()
    };

    state.cloudUser = res.user;
    state.cloudLicense = res.license || null;
    state.cloudMembers = res.members || [];
    state.cloudRevision = res.revision || 1;
    state.session = session;
    state.workspace = res.workspace;
    state.syncState = 'online';
    state.lastSyncedAt = new Date().toISOString();
    state.pendingSync = false;
    state.conflictInfo = null;

    Finmate.Storage.saveWorkspace(res.workspace);
    try {
      global.localStorage.setItem('finmate_session_v1', JSON.stringify(session));
    } catch (_) {}
    notify();
  }

  function activateCloudWorkspace(res) {
    const uiRole = Finmate.Cloud.mapRoleToUI(res.membership.role);
    const session = {
      mode: 'cloud',
      workspaceId: res.workspace.workspaceId,
      userId: res.user.id,
      email: res.user.email,
      role: uiRole,
      displayName: res.membership.display_name || '',
      isDemo: false,
      signedInAt: new Date().toISOString()
    };

    state.cloudUser = res.user;
    state.cloudMembers = res.members || [];
    state.cloudRevision = res.revision || 1;
    state.session = session;
    state.workspace = res.workspace;
    state.syncState = 'online';
    state.lastSyncedAt = new Date().toISOString();
    state.pendingSync = false;
    state.conflictInfo = null;

    // Cache locally for offline reading
    Finmate.Storage.saveWorkspace(res.workspace);
    Finmate.Storage.getSession(); // keep cache consistent
    try {
      global.localStorage.setItem('finmate_session_v1', JSON.stringify(session));
    } catch (_) {}

    Finmate.Cloud.subscribeRealtime(res.workspace.workspaceId, handleRemoteRealtimeUpdate);
    notify();
  }

  function handleRemoteRealtimeUpdate(row) {
    if (!isCloudSession() || !row) return;
    const remoteRev = Number(row.revision) || 1;
    if (remoteRev <= state.cloudRevision) return;

    // If user has unsynced local edits, surface conflict instead of silent overwrite
    if (state.pendingSync) {
      state.syncState = 'conflict';
      state.conflictInfo = {
        serverRevision: remoteRev,
        serverData: row.data,
        updatedAt: row.updated_at
      };
      notify();
      return;
    }

    const updatedWs = Object.assign(
      Finmate.Schema.createEmptyWorkspace({ workspaceId: row.id, familyName: row.family_name }),
      row.data || {}
    );
    updatedWs.workspaceId = row.id;
    state.workspace = updatedWs;
    state.cloudRevision = remoteRev;
    state.lastSyncedAt = new Date().toISOString();
    state.syncState = 'online';
    Finmate.Storage.saveWorkspace(updatedWs);
    notify();
    Finmate.Helpers.showToast('Data keluarga diperbarui oleh pasangan secara realtime.', 'success');
  }

  function scheduleCloudSync() {
    if (!isCloudSession() || !state.workspace) return;
    state.pendingSync = true;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      state.syncState = 'offline';
      notify();
      return;
    }

    if (syncTimer) clearTimeout(syncTimer);
    state.syncState = 'syncing';
    notify();

    syncTimer = setTimeout(function () {
      flushCloudSync();
    }, 450);
  }

  async function flushCloudSync() {
    if (!isCloudSession() || !state.workspace) return { ok: true };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      state.syncState = 'offline';
      notify();
      return { ok: false, offline: true };
    }

    state.syncState = 'syncing';
    notify();

    let res;
    if (isApiSession()) {
      if (!Finmate.Api || !Finmate.Api.isConfigured()) {
        state.syncState = 'offline';
        notify();
        return { ok: false, offline: true };
      }
      res = await Finmate.Api.saveWorkspace(state.cloudRevision, state.workspace);
    } else {
      if (!Finmate.Cloud || !Finmate.Cloud.isReady()) {
        state.syncState = 'offline';
        notify();
        return { ok: false, offline: true };
      }
      res = await Finmate.Cloud.saveWorkspace(
        state.workspace.workspaceId,
        state.cloudRevision,
        state.workspace
      );
    }

    if (res.offline) {
      state.syncState = 'offline';
      notify();
      return { ok: false, offline: true };
    }

    if (res.ok) {
      state.cloudRevision = res.revision;
      state.pendingSync = false;
      state.conflictInfo = null;
      state.syncState = 'online';
      state.lastSyncedAt = new Date().toISOString();
      notify();
      return { ok: true };
    }

    if (res.conflict) {
      state.syncState = 'conflict';
      state.conflictInfo = {
        serverRevision: res.serverRevision,
        serverData: res.serverData,
        updatedAt: res.updatedAt
      };
      notify();
      return { ok: false, conflict: true };
    }

    state.syncState = 'error';
    notify();
    return { ok: false, error: res.error };
  }

  async function resolveConflict(choice) {
    if (!state.conflictInfo || !isCloudSession()) return;
    const info = state.conflictInfo;

    if (choice === 'server') {
      const serverWs = Object.assign(
        Finmate.Schema.createEmptyWorkspace({ workspaceId: state.workspace.workspaceId }),
        info.serverData || {}
      );
      serverWs.workspaceId = state.workspace.workspaceId;
      state.workspace = serverWs;
      state.cloudRevision = info.serverRevision;
      state.pendingSync = false;
      state.conflictInfo = null;
      state.syncState = 'online';
      Finmate.Storage.saveWorkspace(serverWs);
      notify();
      Finmate.Helpers.showToast('Versi terbaru dari cloud telah diterapkan.', 'success');
      return;
    }

    // choice === 'local': force-save local version on top of latest server revision
    state.cloudRevision = info.serverRevision;
    state.conflictInfo = null;
    await flushCloudSync();
    Finmate.Helpers.showToast('Perubahan lokal Anda telah disimpan ke cloud.', 'success');
  }

  function getActiveActorName() {
    if (!state.session || !state.workspace) return 'Anggota';
    if (state.session.displayName) {
      return `${state.session.displayName} (${state.session.role === 'istri' ? 'Istri' : 'Suami'})`;
    }
    const fi = state.workspace.familyIdentity || {};
    if (state.session.role === 'istri') {
      return fi.wife && fi.wife.name ? `${fi.wife.name} (Istri)` : 'Istri';
    }
    return fi.husband && fi.husband.name ? `${fi.husband.name} (Suami)` : 'Suami';
  }

  function setAuth(session, workspace) {
    state.session = Object.assign({ mode: 'local' }, session);
    state.workspace = workspace;
    const isCloudMode = state.session.mode === 'cloud' || state.session.mode === 'api';
    state.syncState = isCloudMode
      ? (typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online')
      : 'local';
    notify();
  }

  function setCloudPendingUser(user, license) {
    state.cloudUser = user;
    state.cloudLicense = license || null;
    state.session = null;
    state.workspace = null;
    notify();
  }

  function updateWorkspace(mutator, activityMessage) {
    if (!state.workspace) return false;
    mutator(state.workspace);

    if (activityMessage) {
      if (!Array.isArray(state.workspace.activities)) {
        state.workspace.activities = [];
      }
      state.workspace.activities.unshift({
        id: Finmate.Helpers.generateId('act'),
        actor: getActiveActorName(),
        message: activityMessage,
        createdAt: new Date().toISOString()
      });
      if (state.workspace.activities.length > 30) {
        state.workspace.activities = state.workspace.activities.slice(0, 30);
      }
    }

    const ok = Finmate.Storage.saveWorkspace(state.workspace);
    notify();

    if (isCloudSession()) {
      scheduleCloudSync();
    }
    return ok;
  }

  function replaceWorkspace(newWorkspace, activityMessage) {
    state.workspace = newWorkspace;
    if (activityMessage) {
      state.workspace.activities = state.workspace.activities || [];
      state.workspace.activities.unshift({
        id: Finmate.Helpers.generateId('act'),
        actor: getActiveActorName(),
        message: activityMessage,
        createdAt: new Date().toISOString()
      });
    }
    Finmate.Storage.saveWorkspace(state.workspace);
    notify();

    if (isCloudSession()) {
      scheduleCloudSync();
    }
  }

  function switchRole(role) {
    if (isCloudSession()) return; // Role in cloud is fixed per couple member account
    const updated = Finmate.Storage.switchRole(role);
    if (updated) {
      state.session = Object.assign({ mode: 'local' }, updated);
      notify();
    }
  }

  async function logout() {
    if (isApiSession() && Finmate.Api) {
      await Finmate.Api.logout();
    } else if (isCloudSession() && Finmate.Cloud) {
      await Finmate.Cloud.signOut();
    }
    Finmate.Storage.logout();
    state.session = null;
    state.workspace = null;
    state.cloudUser = null;
    state.cloudLicense = null;
    state.cloudMembers = [];
    state.cloudRevision = 1;
    state.syncState = 'local';
    state.pendingSync = false;
    state.conflictInfo = null;
    state.mobileDrawerOpen = false;
    notify();
  }

  function setRoute(route) {
    state.currentRoute = route;
    state.mobileDrawerOpen = false;
    notify();
  }

  function toggleMobileDrawer(force) {
    state.mobileDrawerOpen = typeof force === 'boolean' ? force : !state.mobileDrawerOpen;
    notify();
  }

  // Listen to browser online/offline transitions
  if (typeof global.addEventListener === 'function') {
    global.addEventListener('online', function () {
      if (isCloudSession()) {
        if (state.pendingSync) {
          flushCloudSync();
        } else {
          state.syncState = 'online';
          notify();
        }
      }
    });
    global.addEventListener('offline', function () {
      if (isCloudSession()) {
        state.syncState = 'offline';
        notify();
      }
    });
  }

  Finmate.Store = {
    state,
    subscribe,
    isCloudSession,
    isApiSession,
    initFromStorage,
    initCloudSessionIfAvailable,
    activateApiWorkspace,
    activateCloudWorkspace,
    setCloudPendingUser,
    flushCloudSync,
    resolveConflict,
    getActiveActorName,
    setAuth,
    updateWorkspace,
    replaceWorkspace,
    switchRole,
    logout,
    setRoute,
    toggleMobileDrawer
  };
})(window);
