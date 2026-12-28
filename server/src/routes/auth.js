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
  normalizeEmail,
  isValidEmail,
  validatePasswordStrength
} = require('../utils/security');
const { setSessionCookies, clearSessionCookies } = require('../utils/cookies');
const { createRateLimiter } = require('../middleware/rate-limit');
const { requireAuth, requireCsrf, fetchUserLicense } = require('../middleware/auth');
const mailer = require('../services/mailer');

const router = express.Router();

const registerLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 15 });
const emailActionLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 8 });

async function issueAuthToken(clientOrPool, userId, tokenType, ttlMs) {
  const rawToken = generateSessionToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlMs);

  // Invalidate prior unused tokens of same type for this user
  await clientOrPool.query(
    'DELETE FROM auth_tokens WHERE user_id = $1 AND token_type = $2 AND used_at IS NULL',
    [userId, tokenType]
  );

  await clientOrPool.query(
    `INSERT INTO auth_tokens (user_id, token_type, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [userId, tokenType, tokenHash, expiresAt]
  );

  return { rawToken, expiresAt };
}

async function writeAudit(clientOrPool, actorId, action, metadata, ip) {
  await clientOrPool.query(
    `INSERT INTO audit_logs (actor_user_id, action, metadata, ip_address)
     VALUES ($1, $2, $3::jsonb, $4)`,
    [actorId || null, action, JSON.stringify(metadata || {}), ip || null]
  );
}

// POST /api/auth/register
router.post('/register', registerLimiter, async (req, res, next) => {
  const email = normalizeEmail(req.body && req.body.email);
  const password = String((req.body && req.body.password) || '');
  const displayName = String((req.body && req.body.displayName) || '').trim().slice(0, 120);

  if (!isValidEmail(email)) {
    return res.status(400).json({ ok: false, error: 'Format email tidak valid.' });
  }
  const pwCheck = validatePasswordStrength(password);
  if (!pwCheck.ok) {
    return res.status(400).json({ ok: false, error: pwCheck.error });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const dup = await client.query('SELECT id FROM users WHERE email = $1 LIMIT 1', [email]);
    if (dup.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ ok: false, error: 'Email sudah terdaftar.' });
    }

    const passwordHash = await hashPassword(password);
    const userRes = await client.query(
      `INSERT INTO users (email, password_hash, display_name, account_role)
       VALUES ($1, $2, $3, 'user')
       RETURNING id, email, display_name, account_role, created_at`,
      [email, passwordHash, displayName]
    );
    const user = userRes.rows[0];

    // Check if an existing license already lists this email as owner or spouse; otherwise create pending lifetime license
    const existingLic = await client.query(
      `SELECT id, license_key, status, license_type, max_members, expires_at
       FROM licenses WHERE owner_email = $1 OR spouse_email = $1 LIMIT 1`,
      [email]
    );

    let license = existingLic.rows[0];
    if (!license) {
      const licRes = await client.query(
        `INSERT INTO licenses (license_key, owner_email, license_type, status, max_members, expires_at)
         VALUES ($1, $2, 'lifetime', 'pending', 2, NULL)
         RETURNING id, license_key, status, license_type, max_members, expires_at`,
        [generateLicenseKey(), email]
      );
      license = licRes.rows[0];
    }

    const verifyToken = await issueAuthToken(
      client,
      user.id,
      'email_verification',
      env.auth.emailVerifyTtlHours * 3600 * 1000
    );

    await writeAudit(client, user.id, 'auth.register', { licenseStatus: license.status }, req.ip);
    await client.query('COMMIT');

    const mailRes = await mailer.sendEmailVerification({
      to: user.email,
      displayName: user.display_name,
      rawToken: verifyToken.rawToken
    });

    return res.status(201).json({
      ok: true,
      emailVerificationRequired: env.auth.requireEmailVerification,
      emailDispatched: Boolean(mailRes.ok && !mailRes.skipped),
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        accountRole: user.account_role
      },
      license: {
        id: license.id,
        licenseKey: license.license_key,
        status: license.status,
        licenseType: license.license_type,
        maxMembers: license.max_members,
        expiresAt: license.expires_at
      }
    });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    if (err && err.code === '23505') {
      return res.status(409).json({ ok: false, error: 'Email sudah terdaftar.' });
    }
    return next(err);
  } finally {
    client.release();
  }
});

// POST /api/auth/login
router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body && req.body.email);
    const password = String((req.body && req.body.password) || '');

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ ok: false, error: 'Email dan password wajib diisi.' });
    }

    const { rows } = await pool.query(
      `SELECT id, email, password_hash, display_name, account_role, email_verified_at, is_active
       FROM users WHERE email = $1 LIMIT 1`,
      [email]
    );

    const user = rows[0];
    const valid = user && user.is_active ? await verifyPassword(password, user.password_hash) : false;

    if (!valid) {
      return res.status(401).json({ ok: false, error: 'Email atau password salah.' });
    }

    if (env.auth.requireEmailVerification && !user.email_verified_at) {
      return res.status(403).json({
        ok: false,
        code: 'EMAIL_NOT_VERIFIED',
        error: 'Email belum diverifikasi. Silakan cek inbox email Anda.'
      });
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

    await writeAudit(pool, user.id, 'auth.login', {}, req.ip);

    setSessionCookies(res, rawToken, csrfToken);
    const license = await fetchUserLicense(user.email);

    return res.json({
      ok: true,
      csrfToken,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        accountRole: user.account_role
      },
      license: license
        ? {
            id: license.id,
            licenseKey: license.license_key,
            status: license.status,
            licenseType: license.license_type,
            maxMembers: license.max_members,
            expiresAt: license.expires_at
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
    await writeAudit(pool, req.user.id, 'auth.logout', {}, req.ip);
    clearSessionCookies(res);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const license = await fetchUserLicense(req.user.email);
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

// POST /api/auth/verify-email (single-use hashed token verification)
router.post('/verify-email', emailActionLimiter, async (req, res, next) => {
  const rawToken = String((req.body && req.body.token) || '').trim();
  if (!rawToken || rawToken.length < 16) {
    return res.status(400).json({ ok: false, error: 'Token verifikasi tidak valid.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const tokenHash = hashToken(rawToken);
    const { rows } = await client.query(
      `SELECT id, user_id, expires_at, used_at
       FROM auth_tokens
       WHERE token_hash = $1 AND token_type = 'email_verification'
       FOR UPDATE`,
      [tokenHash]
    );

    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ ok: false, error: 'Token verifikasi tidak valid.' });
    }
    const tok = rows[0];
    if (tok.used_at) {
      await client.query('ROLLBACK');
      return res.status(409).json({ ok: false, error: 'Token verifikasi sudah digunakan.' });
    }
    if (new Date(tok.expires_at) <= new Date()) {
      await client.query('ROLLBACK');
      return res.status(410).json({ ok: false, error: 'Token verifikasi telah kedaluwarsa.' });
    }

    await client.query('UPDATE auth_tokens SET used_at = NOW() WHERE id = $1', [tok.id]);
    await client.query(
      'UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()), updated_at = NOW() WHERE id = $1',
      [tok.user_id]
    );
    await writeAudit(client, tok.user_id, 'auth.email_verified', {}, req.ip);
    await client.query('COMMIT');

    return res.json({ ok: true, message: 'Email berhasil diverifikasi. Silakan login.' });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    return next(err);
  } finally {
    client.release();
  }
});

// POST /api/auth/resend-verification (anti-enumeration generic 200)
router.post('/resend-verification', emailActionLimiter, async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body && req.body.email);
    if (!isValidEmail(email)) {
      return res.status(400).json({ ok: false, error: 'Format email tidak valid.' });
    }

    const { rows } = await pool.query(
      'SELECT id, email, display_name, email_verified_at, is_active FROM users WHERE email = $1 LIMIT 1',
      [email]
    );

    if (rows.length > 0 && rows[0].is_active && !rows[0].email_verified_at) {
      const user = rows[0];
      const tok = await issueAuthToken(pool, user.id, 'email_verification', env.auth.emailVerifyTtlHours * 3600 * 1000);
      await mailer.sendEmailVerification({ to: user.email, displayName: user.display_name, rawToken: tok.rawToken });
    }

    return res.json({
      ok: true,
      message: 'Jika email terdaftar dan belum terverifikasi, tautan verifikasi baru telah dikirim.'
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/forgot-password (anti-enumeration generic 200)
router.post('/forgot-password', emailActionLimiter, async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body && req.body.email);
    if (!isValidEmail(email)) {
      return res.status(400).json({ ok: false, error: 'Format email tidak valid.' });
    }

    const { rows } = await pool.query(
      'SELECT id, email, display_name, is_active FROM users WHERE email = $1 LIMIT 1',
      [email]
    );

    if (rows.length > 0 && rows[0].is_active) {
      const user = rows[0];
      const tok = await issueAuthToken(pool, user.id, 'password_reset', env.auth.passwordResetTtlMinutes * 60 * 1000);
      await writeAudit(pool, user.id, 'auth.password_reset_requested', {}, req.ip);
      await mailer.sendPasswordReset({ to: user.email, displayName: user.display_name, rawToken: tok.rawToken });
    }

    return res.json({
      ok: true,
      message: 'Jika email terdaftar, tautan reset password telah dikirim ke inbox Anda.'
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/reset-password (single-use hashed token + revokes ALL old sessions)
router.post('/reset-password', emailActionLimiter, async (req, res, next) => {
  const rawToken = String((req.body && req.body.token) || '').trim();
  const newPassword = String((req.body && req.body.newPassword) || '');

  if (!rawToken || rawToken.length < 16) {
    return res.status(400).json({ ok: false, error: 'Token reset password tidak valid.' });
  }
  const pwCheck = validatePasswordStrength(newPassword);
  if (!pwCheck.ok) {
    return res.status(400).json({ ok: false, error: pwCheck.error });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const tokenHash = hashToken(rawToken);
    const { rows } = await client.query(
      `SELECT id, user_id, expires_at, used_at
       FROM auth_tokens
       WHERE token_hash = $1 AND token_type = 'password_reset'
       FOR UPDATE`,
      [tokenHash]
    );

    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ ok: false, error: 'Token reset password tidak valid.' });
    }
    const tok = rows[0];
    if (tok.used_at) {
      await client.query('ROLLBACK');
      return res.status(409).json({ ok: false, error: 'Token reset password sudah digunakan.' });
    }
    if (new Date(tok.expires_at) <= new Date()) {
      await client.query('ROLLBACK');
      return res.status(410).json({ ok: false, error: 'Token reset password telah kedaluwarsa.' });
    }

    const newHash = await hashPassword(newPassword);
    await client.query('UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1', [tok.user_id, newHash]);
    await client.query('UPDATE auth_tokens SET used_at = NOW() WHERE id = $1', [tok.id]);

    // Revoke ALL existing active sessions for this user
    await client.query(
      'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
      [tok.user_id]
    );

    await writeAudit(client, tok.user_id, 'auth.password_reset_completed', {}, req.ip);
    await client.query('COMMIT');
    clearSessionCookies(res);

    return res.json({ ok: true, message: 'Password berhasil diperbarui. Silakan login dengan password baru.' });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    return next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
