'use strict';

const express = require('express');
const { pool } = require('../db/pool');
const env = require('../config/env');
const {
  hashPassword,
  verifyPassword,
  generateSessionToken,
  hashToken,
  generateCsrfToken,
  generateLicenseKey,
  normalizeUsername,
  isValidUsername,
  normalizeEmail,
  validatePasswordStrength
} = require('../utils/security');
const { setSessionCookies, clearSessionCookies } = require('../utils/cookies');
const { createRateLimiter } = require('../middleware/rate-limit');
const { requireAuth, requireCsrf, fetchUserLicense } = require('../middleware/auth');

const router = express.Router();

const registerLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 15 });
const resetReqLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 8 });

async function writeAudit(clientOrPool, actorId, workspaceId, action, metadata, ip) {
  await clientOrPool.query(
    `INSERT INTO audit_logs (actor_user_id, workspace_id, action, metadata, ip_address)
     VALUES ($1, $2, $3, $4::jsonb, $5)`,
    [actorId || null, workspaceId || null, action, JSON.stringify(metadata || {}), ip || null]
  );
}

// POST /api/auth/register (Family Registration: 1 License + 2 Accounts [husband & wife] + 1 Workspace)
router.post('/register', registerLimiter, async (req, res, next) => {
  const body = req.body || {};
  const familyName = String(body.familyName || '').trim().slice(0, 120);
  const husband = body.husband || {};
  const wife = body.wife || {};

  const hName = String(husband.name || husband.displayName || '').trim().slice(0, 120);
  const hUsername = normalizeUsername(husband.username);
  const hPassword = String(husband.password || '');

  const wName = String(wife.name || wife.displayName || '').trim().slice(0, 120);
  const wUsername = normalizeUsername(wife.username);
  const wPassword = String(wife.password || '');

  if (!familyName) {
    return res.status(400).json({ ok: false, error: 'Nama keluarga wajib diisi.' });
  }
  if (!hName || !wName) {
    return res.status(400).json({ ok: false, error: 'Nama suami dan nama istri wajib diisi.' });
  }
  if (!isValidUsername(hUsername)) {
    return res.status(400).json({ ok: false, error: 'Username suami tidak valid (3–32 karakter: huruf kecil, angka, titik, underscore, strip).' });
  }
  if (!isValidUsername(wUsername)) {
    return res.status(400).json({ ok: false, error: 'Username istri tidak valid (3–32 karakter: huruf kecil, angka, titik, underscore, strip).' });
  }
  if (hUsername === wUsername) {
    return res.status(400).json({ ok: false, error: 'Username suami dan istri harus berbeda.' });
  }

  const hPwCheck = validatePasswordStrength(hPassword);
  if (!hPwCheck.ok) {
    return res.status(400).json({ ok: false, error: `Password suami: ${hPwCheck.error}` });
  }
  const wPwCheck = validatePasswordStrength(wPassword);
  if (!wPwCheck.ok) {
    return res.status(400).json({ ok: false, error: `Password istri: ${wPwCheck.error}` });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const dup = await client.query(
      'SELECT username FROM users WHERE username = $1 OR username = $2 LIMIT 1',
      [hUsername, wUsername]
    );
    if (dup.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        ok: false,
        error: `Username "${dup.rows[0].username}" sudah digunakan. Silakan pilih username lain.`
      });
    }

    const [hHash, wHash] = await Promise.all([hashPassword(hPassword), hashPassword(wPassword)]);

    // 1. Create single pending lifetime family license
    const licRes = await client.query(
      `INSERT INTO licenses (license_key, owner_email, spouse_email, license_type, status, max_members, expires_at)
       VALUES ($1, NULL, NULL, 'lifetime', 'pending', 2, NULL)
       RETURNING id, license_key, status, license_type, max_members, expires_at`,
      [generateLicenseKey()]
    );
    const license = licRes.rows[0];

    // 2. Create Husband & Wife accounts linked to the same family license
    const hUserRes = await client.query(
      `INSERT INTO users (username, email, password_hash, display_name, account_role, license_id, is_active)
       VALUES ($1, NULL, $2, $3, 'user', $4, true)
       RETURNING id, username, display_name, account_role, license_id`,
      [hUsername, hHash, hName, license.id]
    );
    const hUser = hUserRes.rows[0];

    const wUserRes = await client.query(
      `INSERT INTO users (username, email, password_hash, display_name, account_role, license_id, is_active)
       VALUES ($1, NULL, $2, $3, 'user', $4, true)
       RETURNING id, username, display_name, account_role, license_id`,
      [wUsername, wHash, wName, license.id]
    );
    const wUser = wUserRes.rows[0];

    // 3. Create single shared Family Workspace atomically (UNIQUE license_id prevents duplicates)
    const initialData = {
      schemaVersion: 1,
      familyIdentity: {
        familyName,
        husband: { name: hName },
        wife: { name: wName },
        children: []
      }
    };
    const wsRes = await client.query(
      `INSERT INTO workspaces (license_id, family_name, schema_version, revision, data, created_by, updated_by)
       VALUES ($1, $2, 1, 1, $3::jsonb, $4, $4)
       RETURNING id, family_name`,
      [license.id, familyName, JSON.stringify(initialData), hUser.id]
    );
    const workspace = wsRes.rows[0];

    // 4. Link both accounts as Husband & Wife members
    await client.query(
      `INSERT INTO workspace_members (workspace_id, user_id, role, display_name)
       VALUES ($1, $2, 'husband', $3), ($1, $4, 'wife', $5)`,
      [workspace.id, hUser.id, hName, wUser.id, wName]
    );

    await writeAudit(
      client,
      hUser.id,
      workspace.id,
      'auth.family_register',
      { licenseId: license.id, licenseStatus: license.status, husbandUsername: hUsername, wifeUsername: wUsername },
      req.ip
    );

    await client.query('COMMIT');

    return res.status(201).json({
      ok: true,
      message: 'Registrasi keluarga berhasil! Lisensi keluarga Anda menunggu persetujuan admin sebelum kedua akun dapat login.',
      license: {
        id: license.id,
        licenseKey: license.license_key,
        status: license.status,
        licenseType: license.license_type,
        maxMembers: license.max_members,
        expiresAt: license.expires_at
      },
      workspace: {
        id: workspace.id,
        familyName: workspace.family_name
      },
      members: [
        { role: 'husband', username: hUser.username, displayName: hUser.display_name },
        { role: 'wife', username: wUser.username, displayName: wUser.display_name }
      ]
    });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    if (err && err.code === '23505') {
      return res.status(409).json({ ok: false, error: 'Username sudah terdaftar. Silakan pilih username lain.' });
    }
    return next(err);
  } finally {
    client.release();
  }
});

// POST /api/auth/login (Username OR legacy Email + Password — NO email verification gate)
router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const rawId = String((req.body && (req.body.username || req.body.identifier || req.body.email)) || '').trim();
    const password = String((req.body && req.body.password) || '');

    if (!rawId || !password) {
      return res.status(400).json({ ok: false, error: 'Username dan password wajib diisi.' });
    }

    const cleanId = rawId.includes('@') ? normalizeEmail(rawId) : normalizeUsername(rawId);

    const { rows } = await pool.query(
      `SELECT id, username, email, license_id, password_hash, display_name, account_role, must_change_password, is_active
       FROM users
       WHERE username = $1 OR (email IS NOT NULL AND email = $1)
       LIMIT 1`,
      [cleanId]
    );

    const user = rows[0];
    const valid = user && user.is_active ? await verifyPassword(password, user.password_hash) : false;

    if (!valid) {
      return res.status(401).json({ ok: false, error: 'Username atau password salah.' });
    }

    const rawToken = generateSessionToken();
    const tokenHash = hashToken(rawToken);
    const csrfToken = generateCsrfToken();
    const expiresAt = new Date(Date.now() + env.session.ttlHours * 3600 * 1000);

    await pool.query(
      `INSERT INTO sessions (session_token_hash, user_id, ip_address, user_agent, expires_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [tokenHash, user.id, req.ip || null, String(req.headers['user-agent'] || '').slice(0, 250), expiresAt]
    );

    await writeAudit(pool, user.id, null, 'auth.login', { username: user.username || null }, req.ip);

    setSessionCookies(res, rawToken, csrfToken);
    const license = await fetchUserLicense({ licenseId: user.license_id, email: user.email });

    return res.json({
      ok: true,
      csrfToken,
      user: {
        id: user.id,
        username: user.username || null,
        email: user.email || null,
        displayName: user.display_name,
        accountRole: user.account_role,
        mustChangePassword: Boolean(user.must_change_password)
      },
      license: license
        ? {
            id: license.id,
            licenseKey: license.license_key,
            status: license.status,
            licenseType: license.license_type,
            maxMembers: license.max_members,
            expiresAt: license.expires_at,
            canAccessApp: license.status === 'active'
          }
        : null
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    await pool.query('UPDATE sessions SET revoked_at = NOW() WHERE id = $1', [req.sessionId]);
    await writeAudit(pool, req.user.id, null, 'auth.logout', {}, req.ip);
    clearSessionCookies(res);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const license = await fetchUserLicense({ licenseId: req.user.licenseId, email: req.user.email });
    return res.json({
      ok: true,
      csrfToken: req.csrfCookie || null,
      user: req.user,
      license: license
        ? {
            id: license.id,
            licenseKey: license.license_key,
            status: license.status,
            licenseType: license.license_type,
            maxMembers: license.max_members,
            expiresAt: license.expires_at,
            canAccessApp: license.status === 'active'
          }
        : null
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/request-password-reset (Queues a recovery request for Admin; anti-enumeration generic 200)
router.post('/request-password-reset', resetReqLimiter, async (req, res, next) => {
  try {
    const rawId = String((req.body && (req.body.username || req.body.identifier)) || '').trim();
    const note = String((req.body && req.body.note) || '').trim().slice(0, 300);

    if (!rawId) {
      return res.status(400).json({ ok: false, error: 'Username wajib diisi.' });
    }

    const cleanId = rawId.includes('@') ? normalizeEmail(rawId) : normalizeUsername(rawId);
    const { rows } = await pool.query(
      'SELECT id, username, is_active FROM users WHERE username = $1 OR (email IS NOT NULL AND email = $1) LIMIT 1',
      [cleanId]
    );

    if (rows.length > 0 && rows[0].is_active) {
      const user = rows[0];
      await pool.query(
        `INSERT INTO password_reset_requests (user_id, username, note, status)
         VALUES ($1, $2, $3, 'pending')`,
        [user.id, user.username || cleanId, note]
      );
      await writeAudit(pool, user.id, null, 'auth.password_reset_requested', { via: 'admin_queue' }, req.ip);
    }

    return res.json({
      ok: true,
      message: 'Jika username terdaftar, permintaan reset password telah diteruskan ke admin FINMATE.'
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
