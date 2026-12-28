/* ==========================================================================
   FINMATE – Supabase Configuration (Anon / Publishable Key Only)
   NEVER place a Supabase service_role key in frontend code.
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const CONFIG_KEY = 'finmate_supabase_cfg_v1';

  // Optional static defaults (leave empty if configured via UI)
  const DEFAULT_CONFIG = {
    url: '',
    anonKey: ''
  };

  function getConfig() {
    try {
      const raw = global.localStorage.getItem(CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.url && parsed.anonKey) {
          return { url: String(parsed.url).trim(), anonKey: String(parsed.anonKey).trim() };
        }
      }
    } catch (err) {
      console.error('[FINMATE Config] Gagal membaca config:', err);
    }
    return {
      url: DEFAULT_CONFIG.url,
      anonKey: DEFAULT_CONFIG.anonKey
    };
  }

  function looksLikeServiceRoleKey(key) {
    try {
      const parts = String(key || '').split('.');
      if (parts.length !== 3) return false;
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      return payload && payload.role === 'service_role';
    } catch (_) {
      return false;
    }
  }

  function saveConfig(url, anonKey) {
    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    const cleanKey = String(anonKey || '').trim();

    if (!cleanUrl || !cleanUrl.startsWith('https://')) {
      return { ok: false, error: 'URL Supabase harus diawali https://' };
    }
    if (!cleanKey || cleanKey.length < 20) {
      return { ok: false, error: 'Anon / Publishable key tidak valid.' };
    }
    if (looksLikeServiceRoleKey(cleanKey)) {
      return { ok: false, error: 'DILARANG menggunakan service_role key di frontend! Gunakan anon/publishable key.' };
    }

    global.localStorage.setItem(CONFIG_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey }));
    return { ok: true };
  }

  function clearConfig() {
    global.localStorage.removeItem(CONFIG_KEY);
  }

  function isConfigured() {
    const cfg = getConfig();
    return Boolean(cfg.url && cfg.anonKey);
  }

  Finmate.SupabaseConfig = {
    getConfig,
    saveConfig,
    clearConfig,
    isConfigured,
    looksLikeServiceRoleKey
  };
})(window);
