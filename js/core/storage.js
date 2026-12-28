/* ==========================================================================
   FINMATE – Data & Account Repository (Local Persistence, Cloud-Ready API)
   Isolated per-family workspaces with Husband & Wife shared access
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});

  const ACCOUNTS_KEY = 'finmate_accounts_v1';
  const SESSION_KEY = 'finmate_session_v1';
  const WS_PREFIX = 'finmate_ws_v1_';

  function readJSON(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      console.error('[FINMATE Storage] Gagal membaca key:', key, err);
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.error('[FINMATE Storage] Gagal menyimpan key:', key, err);
      return false;
    }
  }

  function getAccounts() {
    return readJSON(ACCOUNTS_KEY, []);
  }

  function saveAccounts(accounts) {
    return writeJSON(ACCOUNTS_KEY, accounts);
  }

  function getSession() {
    return readJSON(SESSION_KEY, null);
  }

  function setSession(session) {
    if (!session) {
      global.localStorage.removeItem(SESSION_KEY);
      return;
    }
    writeJSON(SESSION_KEY, session);
  }

  function getWorkspace(workspaceId) {
    if (!workspaceId) return null;
    return readJSON(WS_PREFIX + workspaceId, null);
  }

  function saveWorkspace(workspace) {
    if (!workspace || !workspace.workspaceId) return false;
    workspace.updatedAt = new Date().toISOString();
    return writeJSON(WS_PREFIX + workspace.workspaceId, workspace);
  }

  function registerFamily(payload) {
    const familyName = String(payload.familyName || '').trim();
    const husbandName = String(payload.husbandName || '').trim();
    const wifeName = String(payload.wifeName || '').trim();
    const email = String(payload.email || '').trim().toLowerCase();
    const password = String(payload.password || '');
    const role = payload.role === 'istri' ? 'istri' : 'suami';

    if (!familyName) return { ok: false, error: 'Nama keluarga wajib diisi.' };
    if (!husbandName && !wifeName) {
      return { ok: false, error: 'Isi minimal nama suami atau istri.' };
    }
    if (!email || !email.includes('@')) {
      return { ok: false, error: 'Masukkan alamat email yang valid.' };
    }
    if (password.length < 6) {
      return { ok: false, error: 'Password minimal 6 karakter.' };
    }

    const accounts = getAccounts();
    if (accounts.some(function (a) { return a.email === email; })) {
      return { ok: false, error: 'Email sudah terdaftar. Silakan masuk menggunakan akun tersebut.' };
    }

    const workspace = Finmate.Schema.createEmptyWorkspace({
      familyName,
      husbandName,
      wifeName,
      actor: role === 'suami' ? (husbandName || 'Suami') : (wifeName || 'Istri')
    });

    const account = {
      accountId: Finmate.Helpers.generateId('acc'),
      workspaceId: workspace.workspaceId,
      familyCode: workspace.familyCode,
      familyName,
      email,
      passwordHash: Finmate.Helpers.simpleHash(password),
      createdAt: new Date().toISOString()
    };

    accounts.push(account);
    if (!saveAccounts(accounts) || !saveWorkspace(workspace)) {
      return { ok: false, error: 'Gagal menyimpan data ke penyimpanan lokal browser.' };
    }

    const session = {
      workspaceId: workspace.workspaceId,
      accountId: account.accountId,
      email: account.email,
      role,
      isDemo: false,
      signedInAt: new Date().toISOString()
    };
    setSession(session);

    return { ok: true, session, workspace };
  }

  function loginFamily(payload) {
    const identifier = String(payload.identifier || '').trim();
    const password = String(payload.password || '');
    const role = payload.role === 'istri' ? 'istri' : 'suami';

    if (!identifier || !password) {
      return { ok: false, error: 'Email/Kode Keluarga dan password wajib diisi.' };
    }

    const accounts = getAccounts();
    const lower = identifier.toLowerCase();
    const upper = identifier.toUpperCase();

    const account = accounts.find(function (a) {
      return a.email === lower || a.familyCode === upper;
    });

    if (!account) {
      return { ok: false, error: 'Akun atau Kode Keluarga tidak ditemukan di perangkat ini.' };
    }

    if (account.passwordHash !== Finmate.Helpers.simpleHash(password)) {
      return { ok: false, error: 'Password tidak sesuai.' };
    }

    const workspace = getWorkspace(account.workspaceId);
    if (!workspace) {
      return { ok: false, error: 'Data workspace keluarga tidak ditemukan.' };
    }

    const session = {
      workspaceId: account.workspaceId,
      accountId: account.accountId,
      email: account.email,
      role,
      isDemo: false,
      signedInAt: new Date().toISOString()
    };
    setSession(session);

    return { ok: true, session, workspace };
  }

  function enterDemoWorkspace() {
    let demoWs = getWorkspace('ws_demo_finmate');
    if (!demoWs) {
      demoWs = Finmate.Schema.createDemoWorkspace();
      saveWorkspace(demoWs);
    }

    const session = {
      workspaceId: demoWs.workspaceId,
      accountId: 'acc_demo',
      email: 'demo@finmate.local',
      role: 'suami',
      isDemo: true,
      signedInAt: new Date().toISOString()
    };
    setSession(session);
    return { ok: true, session, workspace: demoWs };
  }

  function switchRole(newRole) {
    const session = getSession();
    if (!session) return null;
    session.role = newRole === 'istri' ? 'istri' : 'suami';
    setSession(session);
    return session;
  }

  function logout() {
    setSession(null);
  }

  function exportWorkspaceJSON(workspace) {
    return JSON.stringify(
      {
        app: 'FINMATE',
        exportedAt: new Date().toISOString(),
        schemaVersion: Finmate.Schema.SCHEMA_VERSION,
        workspace
      },
      null,
      2
    );
  }

  function validateBackupJSON(rawText) {
    try {
      const parsed = JSON.parse(rawText);
      const isEnvelope = Boolean(parsed && parsed.app === 'FINMATE' && parsed.workspace);
      const ws = isEnvelope ? parsed.workspace : parsed;
      const schemaVersion = (isEnvelope && parsed.schemaVersion) || (ws && ws.schemaVersion) || 0;

      if (!ws || typeof ws !== 'object') {
        return { ok: false, error: 'File tidak berisi data workspace FINMATE.' };
      }
      if (!ws.familyIdentity || !Array.isArray(ws.goals)) {
        return { ok: false, error: 'Struktur data backup tidak lengkap atau rusak.' };
      }
      if (schemaVersion > Finmate.Schema.SCHEMA_VERSION) {
        return { ok: false, error: `Versi backup (v${schemaVersion}) lebih baru dari aplikasi saat ini.` };
      }

      return {
        ok: true,
        meta: {
          exportedAt: (isEnvelope && parsed.exportedAt) || ws.updatedAt || null,
          schemaVersion: schemaVersion || 1,
          familyName: (ws.familyIdentity && ws.familyIdentity.familyName) || 'Keluarga',
          goalsCount: Array.isArray(ws.goals) ? ws.goals.length : 0,
          financeCount: ws.financial && Array.isArray(ws.financial.items) ? ws.financial.items.length : 0,
          assetsCount: Array.isArray(ws.assets) ? ws.assets.length : 0,
          evalCount: Array.isArray(ws.evaluations) ? ws.evaluations.length : 0
        },
        workspace: ws
      };
    } catch (err) {
      return { ok: false, error: 'File JSON tidak dapat dibaca. Pastikan format file benar.' };
    }
  }

  function importWorkspaceJSON(rawText, currentWorkspaceId) {
    const check = validateBackupJSON(rawText);
    if (!check.ok) return check;
    const ws = Object.assign(Finmate.Schema.createEmptyWorkspace({ workspaceId: currentWorkspaceId }), check.workspace);
    ws.workspaceId = currentWorkspaceId;
    ws.updatedAt = new Date().toISOString();
    saveWorkspace(ws);
    return { ok: true, workspace: ws, meta: check.meta };
  }

  Finmate.Storage = {
    getSession,
    getWorkspace,
    saveWorkspace,
    registerFamily,
    loginFamily,
    enterDemoWorkspace,
    switchRole,
    logout,
    exportWorkspaceJSON,
    validateBackupJSON,
    importWorkspaceJSON
  };
})(window);
