/* ==========================================================================
   FINMATE – Express + Neon Backend API Client (HttpOnly Cookie + CSRF)
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const API_URL_KEY = 'finmate_api_base_url_v1';

  let csrfTokenCache = '';

  function getBaseUrl() {
    try {
      const saved = global.localStorage.getItem(API_URL_KEY);
      if (saved) return String(saved).trim().replace(/\/+$/, '');
    } catch (_) {}
    // On HTTPS/HTTP hosting (e.g. Netlify same-origin proxy), default to relative /api
    try {
      const proto = global.location && global.location.protocol;
      if (proto === 'https:' || proto === 'http:') return '/api';
    } catch (_) {}
    return '';
  }

  function setBaseUrl(url) {
    const clean = String(url || '').trim().replace(/\/+$/, '');
    if (!clean || (!clean.startsWith('/') && !/^https?:\/\//i.test(clean))) {
      return { ok: false, error: 'URL Backend harus berupa /api atau diawali https:// / http://' };
    }
    global.localStorage.setItem(API_URL_KEY, clean);
    return { ok: true, url: clean };
  }

  function buildRequestUrl(baseUrl, apiPath) {
    if (baseUrl === '/api' && apiPath.startsWith('/api/')) return apiPath;
    if (baseUrl.endsWith('/api') && apiPath.startsWith('/api/')) return baseUrl + apiPath.slice(4);
    return baseUrl + apiPath;
  }

  function clearBaseUrl() {
    global.localStorage.removeItem(API_URL_KEY);
    csrfTokenCache = '';
  }

  function isConfigured() {
    return Boolean(getBaseUrl());
  }

  function readCsrfCookie() {
    if (csrfTokenCache) return csrfTokenCache;
    try {
      const cookies = (global.document && global.document.cookie) || '';
      const match = cookies.match(/(?:^|;\s*)finmate_csrf=([^;]+)/);
      return match ? decodeURIComponent(match[1]) : '';
    } catch (_) {
      return '';
    }
  }

  async function request(method, apiPath, body) {
    const baseUrl = getBaseUrl();
    if (!baseUrl) {
      return { ok: false, error: 'URL Backend FINMATE belum dikonfigurasi.' };
    }

    const headers = {};
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (method !== 'GET' && method !== 'HEAD') {
      const csrf = readCsrfCookie();
      if (csrf) headers['X-CSRF-Token'] = csrf;
    }

    try {
      const res = await fetch(buildRequestUrl(baseUrl, apiPath), {
        method,
        credentials: 'include',
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
      });
      let json = {};
      try { json = await res.json(); } catch (_) {}

      if (json && json.csrfToken) {
        csrfTokenCache = json.csrfToken;
      }

      if (res.status === 409 && json && json.conflict) {
        return {
          ok: false,
          conflict: true,
          status: 409,
          serverRevision: json.serverRevision,
          serverData: json.serverData,
          updatedAt: json.updatedAt,
          error: json.error
        };
      }

      if (!res.ok) {
        return Object.assign({ ok: false, status: res.status, error: 'Permintaan gagal.' }, json);
      }

      return Object.assign({ ok: true, status: res.status }, json);
    } catch (err) {
      return { ok: false, offline: true, error: 'Tidak dapat terhubung ke server FINMATE (Offline).' };
    }
  }

  function mapRoleToUI(dbRole) {
    return dbRole === 'wife' ? 'istri' : 'suami';
  }

  function mapRoleToDB(uiRole) {
    return uiRole === 'istri' || uiRole === 'wife' ? 'wife' : 'husband';
  }

  async function registerFamily(payload) {
    return request('POST', '/api/auth/register', payload);
  }

  async function register(email, password, displayName) {
    return request('POST', '/api/auth/register', { email, password, displayName });
  }

  async function login(username, password) {
    return request('POST', '/api/auth/login', { username, password });
  }

  async function requestPasswordReset(username, note) {
    return request('POST', '/api/auth/request-password-reset', { username, note });
  }

  async function logout() {
    const res = await request('POST', '/api/auth/logout');
    csrfTokenCache = '';
    return res;
  }

  async function getMe() {
    return request('GET', '/api/auth/me');
  }

  async function fetchMyWorkspace() {
    const me = await getMe();
    if (!me.ok) return me;

    const license = me.license;
    if (!license || license.status !== 'active') {
      return {
        ok: true,
        user: me.user,
        license,
        licenseInactive: true,
        hasWorkspace: false
      };
    }

    const wsRes = await request('GET', '/api/workspace');
    if (!wsRes.ok) return wsRes;

    if (!wsRes.hasWorkspace) {
      return {
        ok: true,
        user: me.user,
        license,
        isOwner: Boolean(wsRes.isOwner),
        hasWorkspace: false
      };
    }

    const srvWs = wsRes.workspace;
    const mergedWorkspace = Object.assign(
      Finmate.Schema.createEmptyWorkspace({
        workspaceId: srvWs.workspaceId,
        familyName: srvWs.familyName
      }),
      srvWs.data || {}
    );
    mergedWorkspace.workspaceId = srvWs.workspaceId;
    mergedWorkspace.familyIdentity.familyName = srvWs.familyName || mergedWorkspace.familyIdentity.familyName;
    mergedWorkspace.settings = Object.assign({}, mergedWorkspace.settings, { storageMode: 'api' });

    return {
      ok: true,
      hasWorkspace: true,
      user: me.user,
      license,
      isOwner: Boolean(srvWs.isOwner),
      membership: { role: srvWs.myRole, display_name: srvWs.myDisplayName },
      members: srvWs.members || [],
      revision: Number(srvWs.revision) || 1,
      workspace: mergedWorkspace
    };
  }

  async function createWorkspace(familyName, role, displayName) {
    const dbRole = mapRoleToDB(role);
    const initial = Finmate.Schema.createEmptyWorkspace({
      familyName,
      husbandName: dbRole === 'husband' ? displayName : '',
      wifeName: dbRole === 'wife' ? displayName : '',
      actor: displayName || (dbRole === 'husband' ? 'Suami' : 'Istri')
    });
    initial.settings.storageMode = 'api';

    const res = await request('POST', '/api/workspace', {
      familyName,
      role: dbRole,
      displayName,
      data: initial
    });
    if (!res.ok) return res;
    return fetchMyWorkspace();
  }

  async function saveWorkspace(expectedRevision, workspaceData) {
    const familyName = (workspaceData.familyIdentity && workspaceData.familyIdentity.familyName) || 'Keluarga Kami';
    return request('PUT', '/api/workspace', {
      expectedRevision,
      familyName,
      data: workspaceData
    });
  }

  async function createSpouseInvitation(spouseEmail) {
    return request('POST', '/api/invitations', { spouseEmail });
  }

  async function acceptSpouseInvitation(inviteCode, displayName) {
    const res = await request('POST', '/api/invitations/accept', { inviteCode, displayName });
    if (!res.ok) return res;
    return fetchMyWorkspace();
  }

  Finmate.Api = {
    getBaseUrl,
    setBaseUrl,
    clearBaseUrl,
    isConfigured,
    mapRoleToUI,
    mapRoleToDB,
    registerFamily,
    register,
    login,
    requestPasswordReset,
    logout,
    getMe,
    fetchMyWorkspace,
    createWorkspace,
    saveWorkspace,
    createSpouseInvitation,
    acceptSpouseInvitation
  };
})(window);
