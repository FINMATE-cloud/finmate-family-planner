'use strict';

const { pool } = require('../db/pool');
const env = require('../config/env');
const { hashToken, timingSafeEqualStr } = require('../utils/security');
const { SESSION_COOKIE, CSRF_COOKIE, parseCookies } = require('../utils/cookies');

async function requireAuth(req, res, next) {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const rawToken = cookies[SESSION_COOKIE];
    if (!rawToken) {
      return res.status(401).json({ ok: false, error: 'Silakan login terlebih dahulu.' });
    }

    const tokenHash = hashToken(rawToken);
    const { rows } = await pool.query(
      `SELECT s.id AS session_id, u.id, u.username, u.email, u.license_id, u.display_name, u.account_role, u.must_change_password, u.email_verified_at, u.is_active
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.session_token_hash = $1
         AND s.revoked_at IS NULL
         AND s.expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );

    if (rows.length === 0 || !rows[0].is_active) {
      return res.status(401).json({ ok: false, error: 'Sesi tidak valid atau telah berakhir.' });
    }

    const row = rows[0];
    req.sessionId = row.session_id;
    req.csrfCookie = cookies[CSRF_COOKIE] || '';
    req.user = {
      id: row.id,
      username: row.username || null,
      email: row.email || null,
      licenseId: row.license_id || null,
      displayName: row.display_name,
      accountRole: row.account_role,
      mustChangePassword: Boolean(row.must_change_password),
      emailVerifiedAt: row.email_verified_at
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

function requireCsrf(req, res, next) {
  const origin = req.headers.origin;
  if (origin && !env.corsOrigin.includes(origin)) {
    return res.status(403).json({ ok: false, error: 'Origin permintaan tidak valid.' });
  }

  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[CSRF_COOKIE];
  const headerToken = req.headers['x-csrf-token'];

  if (!cookieToken || !headerToken || !timingSafeEqualStr(String(cookieToken), String(headerToken))) {
    return res.status(403).json({ ok: false, error: 'Token CSRF tidak valid.' });
  }

  return next();
}

async function fetchUserLicense(emailOrOpts) {
  let licenseId = null;
  let email = null;
  if (emailOrOpts && typeof emailOrOpts === 'object') {
    licenseId = emailOrOpts.licenseId || null;
    email = emailOrOpts.email || null;
  } else {
    email = emailOrOpts || null;
  }

  if (licenseId) {
    const byId = await pool.query(
      `SELECT id, license_key, owner_email, spouse_email, license_type, status, max_members, expires_at, activated_at, created_at
       FROM licenses WHERE id = $1 LIMIT 1`,
      [licenseId]
    );
    if (byId.rows.length > 0) return byId.rows[0];
  }

  if (email) {
    const byEmail = await pool.query(
      `SELECT id, license_key, owner_email, spouse_email, license_type, status, max_members, expires_at, activated_at, created_at
       FROM licenses
       WHERE owner_email = $1 OR spouse_email = $1
       ORDER BY CASE status WHEN 'active' THEN 1 WHEN 'pending' THEN 2 WHEN 'suspended' THEN 3 ELSE 4 END, created_at DESC
       LIMIT 1`,
      [email]
    );
    return byEmail.rows[0] || null;
  }

  return null;
}

async function requireActiveLicense(req, res, next) {
  try {
    if (!req.user) {
      return res.status(401).json({ ok: false, error: 'Silakan login terlebih dahulu.' });
    }
    const license = await fetchUserLicense({ licenseId: req.user.licenseId, email: req.user.email });
    if (!license || license.status !== 'active') {
      const status = license ? license.status : 'none';
      return res.status(403).json({
        ok: false,
        code: 'LICENSE_INACTIVE',
        licenseStatus: status,
        error: 'Lisensi belum aktif. Silakan tunggu aktivasi dari admin FINMATE.'
      });
    }
    if (license.expires_at && new Date(license.expires_at) <= new Date()) {
      return res.status(403).json({
        ok: false,
        code: 'LICENSE_EXPIRED',
        error: 'Lisensi telah berakhir.'
      });
    }

    req.license = license;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.accountRole !== 'admin') {
    return res.status(403).json({ ok: false, error: 'Akses khusus admin.' });
  }
  return next();
}

module.exports = {
  requireAuth,
  requireCsrf,
  requireActiveLicense,
  requireAdmin,
  fetchUserLicense
};
