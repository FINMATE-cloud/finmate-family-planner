/* ==========================================================================
   FINMATE – Supabase Cloud Adapter, Couple Collaboration & Migration Engine
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});

  let client = null;
  let realtimeChannel = null;

  function resetClient() {
    unsubscribeRealtime();
    client = null;
  }

  function getClient() {
    if (client) return client;
    if (!Finmate.SupabaseConfig.isConfigured()) return null;
    if (!global.supabase || typeof global.supabase.createClient !== 'function') return null;

    const cfg = Finmate.SupabaseConfig.getConfig();
    client = global.supabase.createClient(cfg.url, cfg.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    });
    return client;
  }

  function isReady() {
    return Boolean(getClient());
  }

  function mapRoleToUI(dbRole) {
    return dbRole === 'wife' ? 'istri' : 'suami';
  }

  function mapRoleToDB(uiRole) {
    return uiRole === 'istri' || uiRole === 'wife' ? 'wife' : 'husband';
  }

  // --- Allowlist & Authorization Checks (Server-Side RPC) ---

  async function checkEmailAllowed(email) {
    const sb = getClient();
    if (!sb) return { ok: false, allowed: false, error: 'Supabase belum dikonfigurasi.' };
    const clean = String(email || '').trim().toLowerCase();
    if (!clean) return { ok: false, allowed: false, error: 'Email wajib diisi.' };
    const { data, error } = await sb.rpc('is_email_allowed', { p_email: clean });
    if (error) return { ok: false, allowed: false, error: error.message };
    return { ok: true, allowed: Boolean(data) };
  }

  async function checkMyAuthorization() {
    const sb = getClient();
    if (!sb) return { ok: false, authorized: false, error: 'Supabase tidak tersedia.' };
    const { data, error } = await sb.rpc('check_my_authorization');
    if (error) return { ok: false, authorized: false, error: error.message };
    return {
      ok: true,
      authorized: Boolean(data && data.authorized),
      emailConfirmed: Boolean(data && data.email_confirmed),
      allowlisted: Boolean(data && data.allowlisted)
    };
  }

  // --- Authentication (Supabase Auth + Allowlist + Email Verification) ---

  async function signUp(email, password, displayName) {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Supabase belum dikonfigurasi atau sedang offline.' };
    const cleanEmail = String(email || '').trim().toLowerCase();

    const allowCheck = await checkEmailAllowed(cleanEmail);
    if (!allowCheck.ok) return { ok: false, error: allowCheck.error };
    if (!allowCheck.allowed) {
      return { ok: false, error: 'Email Anda belum terdaftar dalam daftar izin admin FINMATE.' };
    }

    const { data, error } = await sb.auth.signUp({
      email: cleanEmail,
      password: String(password || ''),
      options: { data: { display_name: String(displayName || '').trim() } }
    });
    if (error) return { ok: false, error: error.message };

    const confirmed = Boolean(data.user && data.user.email_confirmed_at);
    if (!confirmed && data.session) {
      await sb.auth.signOut();
    }
    return {
      ok: true,
      user: data.user,
      session: confirmed ? data.session : null,
      needsEmailConfirm: !confirmed
    };
  }

  async function signIn(email, password) {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Supabase belum dikonfigurasi atau sedang offline.' };
    const { data, error } = await sb.auth.signInWithPassword({
      email: String(email || '').trim().toLowerCase(),
      password: String(password || '')
    });
    if (error) return { ok: false, error: error.message };

    if (!data.user || !data.user.email_confirmed_at) {
      await sb.auth.signOut();
      return { ok: false, error: 'Email belum diverifikasi. Silakan klik tautan verifikasi di inbox email Anda.' };
    }

    const authz = await checkMyAuthorization();
    if (!authz.ok || !authz.authorized) {
      await sb.auth.signOut();
      if (authz.ok && !authz.allowlisted) {
        return { ok: false, error: 'Akses ditolak: email Anda tidak terdaftar dalam daftar izin admin FINMATE.' };
      }
      return { ok: false, error: authz.error || 'Akses ditolak: email belum terverifikasi atau belum diizinkan.' };
    }

    return { ok: true, user: data.user, session: data.session };
  }

  async function signOut() {
    unsubscribeRealtime();
    const sb = getClient();
    if (sb) {
      await sb.auth.signOut();
    }
  }

  async function getAuthSession() {
    const sb = getClient();
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data && data.session ? data.session : null;
  }

  // --- Workspace & Couple Membership ---

  async function fetchMyWorkspace() {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Supabase tidak tersedia.' };

    const authSession = await getAuthSession();
    if (!authSession || !authSession.user) {
      return { ok: false, error: 'Sesi login cloud tidak ditemukan.' };
    }

    if (!authSession.user.email_confirmed_at) {
      await signOut();
      return { ok: false, error: 'Email belum diverifikasi.' };
    }

    const authz = await checkMyAuthorization();
    if (!authz.ok || !authz.authorized) {
      await signOut();
      return { ok: false, error: 'Email Anda belum diizinkan oleh admin FINMATE.' };
    }

    const uid = authSession.user.id;
    const { data: memberships, error: mErr } = await sb
      .from('workspace_members')
      .select('workspace_id, role, display_name, joined_at')
      .eq('user_id', uid)
      .limit(1);

    if (mErr) return { ok: false, error: mErr.message };
    if (!memberships || memberships.length === 0) {
      return { ok: true, hasWorkspace: false, user: authSession.user };
    }

    const membership = memberships[0];
    const [wsRes, membersRes] = await Promise.all([
      sb.from('workspaces').select('*').eq('id', membership.workspace_id).single(),
      sb.from('workspace_members').select('user_id, role, display_name, joined_at').eq('workspace_id', membership.workspace_id)
    ]);

    if (wsRes.error) return { ok: false, error: wsRes.error.message };

    const wsRow = wsRes.data;
    const mergedWorkspace = Object.assign(
      Finmate.Schema.createEmptyWorkspace({
        workspaceId: wsRow.id,
        familyName: wsRow.family_name
      }),
      wsRow.data || {}
    );
    mergedWorkspace.workspaceId = wsRow.id;
    mergedWorkspace.familyIdentity.familyName = wsRow.family_name || mergedWorkspace.familyIdentity.familyName;
    mergedWorkspace.settings = Object.assign({}, mergedWorkspace.settings, { storageMode: 'cloud' });

    return {
      ok: true,
      hasWorkspace: true,
      user: authSession.user,
      membership,
      members: membersRes.data || [],
      revision: Number(wsRow.revision) || 1,
      workspace: mergedWorkspace
    };
  }

  async function createWorkspace(familyName, role, displayName) {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Supabase tidak tersedia.' };

    const dbRole = mapRoleToDB(role);
    const initial = Finmate.Schema.createEmptyWorkspace({
      familyName,
      husbandName: dbRole === 'husband' ? displayName : '',
      wifeName: dbRole === 'wife' ? displayName : '',
      actor: displayName || (dbRole === 'husband' ? 'Suami' : 'Istri')
    });
    initial.settings.storageMode = 'cloud';

    const { data, error } = await sb.rpc('create_family_workspace', {
      p_family_name: familyName,
      p_role: dbRole,
      p_display_name: displayName || '',
      p_initial_data: initial
    });

    if (error) return { ok: false, error: error.message };
    return fetchMyWorkspace();
  }

  async function createSpouseInvitation(workspaceId) {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Supabase tidak tersedia.' };
    const { data, error } = await sb.rpc('create_spouse_invitation', {
      p_workspace_id: workspaceId
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, invitation: data };
  }

  async function joinWorkspaceByCode(inviteCode, displayName) {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Supabase tidak tersedia.' };
    const { data, error } = await sb.rpc('join_workspace_by_code', {
      p_invite_code: String(inviteCode || '').trim().toUpperCase(),
      p_display_name: String(displayName || '').trim()
    });
    if (error) return { ok: false, error: error.message };
    return fetchMyWorkspace();
  }

  async function saveWorkspace(workspaceId, expectedRevision, workspaceData) {
    const sb = getClient();
    if (!sb) return { ok: false, error: 'Supabase tidak tersedia.' };

    const familyName = (workspaceData.familyIdentity && workspaceData.familyIdentity.familyName) || 'Keluarga Kami';
    const { data, error } = await sb.rpc('save_workspace_with_revision', {
      p_workspace_id: workspaceId,
      p_expected_revision: expectedRevision,
      p_data: workspaceData,
      p_family_name: familyName
    });

    if (error) return { ok: false, error: error.message };
    if (data && data.status === 'conflict') {
      return {
        ok: false,
        conflict: true,
        serverRevision: Number(data.server_revision),
        serverData: data.server_data,
        updatedAt: data.updated_at
      };
    }
    return { ok: true, revision: Number(data && data.revision) || (expectedRevision + 1) };
  }

  // --- Realtime Synchronization ---

  function subscribeRealtime(workspaceId, onRemoteUpdate) {
    unsubscribeRealtime();
    const sb = getClient();
    if (!sb || !workspaceId) return;

    realtimeChannel = sb
      .channel('finmate-ws-' + workspaceId)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'workspaces',
          filter: 'id=eq.' + workspaceId
        },
        function (payload) {
          if (payload && payload.new && typeof onRemoteUpdate === 'function') {
            onRemoteUpdate(payload.new);
          }
        }
      )
      .subscribe();
  }

  function unsubscribeRealtime() {
    if (realtimeChannel && client) {
      try {
        client.removeChannel(realtimeChannel);
      } catch (_) {}
    }
    realtimeChannel = null;
  }

  // --- Local-to-Cloud Migration (Safe, Deduplicated, Non-Destructive on Error) ---

  function detectLocalWorkspaces() {
    const found = [];
    try {
      for (let i = 0; i < global.localStorage.length; i++) {
        const key = global.localStorage.key(i);
        if (!key || !key.startsWith('finmate_ws_v1_')) continue;
        if (key === 'finmate_ws_v1_ws_demo_finmate') continue;
        const raw = global.localStorage.getItem(key);
        if (!raw) continue;
        const ws = JSON.parse(raw);
        if (!ws || !ws.familyIdentity || ws.settings && ws.settings.storageMode === 'cloud') continue;

        const itemCount =
          (ws.visionBoard ? ws.visionBoard.length : 0) +
          (ws.goals ? ws.goals.length : 0) +
          (ws.financial && ws.financial.items ? ws.financial.items.length : 0) +
          (ws.assets ? ws.assets.length : 0) +
          (ws.educationFund ? ws.educationFund.length : 0) +
          (ws.worshipTravel ? ws.worshipTravel.length : 0) +
          (ws.actionPlans ? ws.actionPlans.length : 0) +
          (ws.evaluations ? ws.evaluations.length : 0);

        found.push({
          storageKey: key,
          workspaceId: ws.workspaceId,
          familyName: ws.familyIdentity.familyName || 'Keluarga Lokal',
          updatedAt: ws.updatedAt,
          itemCount,
          goalsCount: (ws.goals || []).length,
          financeCount: ws.financial && ws.financial.items ? ws.financial.items.length : 0,
          workspace: ws
        });
      }
    } catch (err) {
      console.error('[FINMATE Migration] Error scanning localStorage:', err);
    }
    return found;
  }

  function mergeArrayById(cloudArr, localArr) {
    const map = new Map();
    (Array.isArray(cloudArr) ? cloudArr : []).forEach(function (item) {
      if (item && item.id) map.set(item.id, item);
    });
    (Array.isArray(localArr) ? localArr : []).forEach(function (item) {
      if (item && item.id && !map.has(item.id)) {
        map.set(item.id, item);
      }
    });
    return Array.from(map.values());
  }

  function mergeWorkspacesForMigration(cloudWs, localWs) {
    const merged = JSON.parse(JSON.stringify(cloudWs));
    const lfi = localWs.familyIdentity || {};
    const cfi = merged.familyIdentity || {};

    if ((!cfi.vision || cfi.vision === '') && lfi.vision) cfi.vision = lfi.vision;
    if ((!cfi.mission || cfi.mission === '') && lfi.mission) cfi.mission = lfi.mission;
    if ((!cfi.husband || !cfi.husband.name) && lfi.husband && lfi.husband.name) cfi.husband = lfi.husband;
    if ((!cfi.wife || !cfi.wife.name) && lfi.wife && lfi.wife.name) cfi.wife = lfi.wife;
    cfi.children = mergeArrayById(cfi.children, lfi.children);
    cfi.values = Array.from(new Set((cfi.values || []).concat(lfi.values || [])));
    merged.familyIdentity = cfi;

    merged.visionBoard = mergeArrayById(merged.visionBoard, localWs.visionBoard);
    merged.goals = mergeArrayById(merged.goals, localWs.goals);
    merged.financial = {
      monthlyIncomeTarget: Math.max(
        Finmate.Calc.parseIDR(merged.financial && merged.financial.monthlyIncomeTarget),
        Finmate.Calc.parseIDR(localWs.financial && localWs.financial.monthlyIncomeTarget)
      ),
      items: mergeArrayById(
        merged.financial && merged.financial.items,
        localWs.financial && localWs.financial.items
      )
    };
    merged.assets = mergeArrayById(merged.assets, localWs.assets);
    merged.educationFund = mergeArrayById(merged.educationFund, localWs.educationFund);
    merged.worshipTravel = mergeArrayById(merged.worshipTravel, localWs.worshipTravel);
    merged.actionPlans = mergeArrayById(merged.actionPlans, localWs.actionPlans);
    merged.evaluations = mergeArrayById(merged.evaluations, localWs.evaluations);

    if ((!merged.quickPlanning || !merged.quickPlanning.completedAt) && localWs.quickPlanning && localWs.quickPlanning.completedAt) {
      merged.quickPlanning = localWs.quickPlanning;
    }

    merged.settings = Object.assign({}, merged.settings, { storageMode: 'cloud' });
    return merged;
  }

  async function migrateLocalToCloud(localWs, cloudWorkspaceId, cloudWs, expectedRevision) {
    const merged = mergeWorkspacesForMigration(cloudWs, localWs);
    const saveRes = await saveWorkspace(cloudWorkspaceId, expectedRevision, merged);
    if (!saveRes.ok) {
      // Local data is untouched because we never delete it before verified cloud save!
      return saveRes;
    }
    return { ok: true, workspace: merged, revision: saveRes.revision };
  }

  Finmate.Cloud = {
    resetClient,
    getClient,
    isReady,
    mapRoleToUI,
    mapRoleToDB,
    checkEmailAllowed,
    checkMyAuthorization,
    signUp,
    signIn,
    signOut,
    getAuthSession,
    fetchMyWorkspace,
    createWorkspace,
    createSpouseInvitation,
    joinWorkspaceByCode,
    saveWorkspace,
    subscribeRealtime,
    unsubscribeRealtime,
    detectLocalWorkspaces,
    mergeWorkspacesForMigration,
    migrateLocalToCloud
  };
})(window);
