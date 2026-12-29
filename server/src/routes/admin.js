'use strict';

const crypto = require('crypto');
const express = require('express');
const { pool } = require('../db/pool');
const { requireAuth, requireAdmin, requireCsrf } = require('../middleware/auth');
const { normalizeEmail, isValidEmail, generateLicenseKey, hashPassword, validatePasswordStrength } = require('../utils/security');
const mailer = require('../services/mailer');

const router = express.Router();

const ALLOWED_LICENSE_STATUSES = new Set(['pending', 'active', 'suspended', 'revoked']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.use(requireAuth, requireAdmin);

// 1. ADMIN DASHBOARD STATS
// GET /api/admin/stats
router.get('/stats', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        (SELECT count(*)::int FROM users) AS total_users,
        (SELECT count(*)::int FROM licenses WHERE status = 'active') AS active_licenses,
        (SELECT count(*)::int FROM licenses WHERE status = 'pending') AS pending_licenses,
        (SELECT count(*)::int FROM licenses WHERE status = 'suspended') AS suspended_licenses,
        (SELECT count(*)::int FROM licenses WHERE status = 'revoked') AS revoked_licenses,
        (SELECT count(*)::int FROM workspaces) AS total_workspaces,
        (SELECT count(*)::int FROM purchase_orders) AS total_orders,
        (SELECT count(*)::int FROM purchase_orders WHERE payment_status = 'paid') AS paid_orders,
        (SELECT count(*)::int FROM purchase_orders WHERE payment_status = 'pending') AS pending_orders,
        (SELECT count(*)::int FROM users WHERE created_at >= NOW() - INTERVAL '30 days') AS registrations_30d,
        (SELECT count(*)::int FROM licenses WHERE activated_at >= NOW() - INTERVAL '30 days') AS activations_30d
    `);
    return res.json({ ok: true, stats: rows[0] });
  } catch (err) {
    return next(err);
  }
});

// 2. USER MANAGEMENT
// GET /api/admin/users?q=
router.get('/users', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const pattern = q ? `%${q}%` : null;

    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.email, u.display_name, u.account_role, u.must_change_password, u.is_active, u.created_at,
              l.id AS license_id, l.license_key, l.status AS license_status, l.license_type, l.expires_at,
              wm.workspace_id, wm.role AS workspace_role, w.family_name
       FROM users u
       LEFT JOIN licenses l ON l.id = u.license_id
         OR (u.license_id IS NULL AND u.email IS NOT NULL AND (l.owner_email = u.email OR l.spouse_email = u.email))
       LEFT JOIN workspace_members wm ON wm.user_id = u.id
       LEFT JOIN workspaces w ON w.id = wm.workspace_id
       WHERE ($1::text IS NULL OR COALESCE(u.username, '') ILIKE $1 OR COALESCE(u.email, '') ILIKE $1 OR u.display_name ILIKE $1)
       ORDER BY u.created_at DESC
       LIMIT 200`,
      [pattern]
    );
    return res.json({ ok: true, users: rows });
  } catch (err) {
    return next(err);
  }
});

// 3. LICENSE MANAGEMENT
// GET /api/admin/licenses?q=&status=
router.get('/licenses', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const status = String(req.query.status || '').trim().toLowerCase();
    const pattern = q ? `%${q}%` : null;
    const statusFilter = ALLOWED_LICENSE_STATUSES.has(status) ? status : null;

    const { rows } = await pool.query(
      `SELECT l.id, l.license_key, l.order_id, l.owner_email, l.spouse_email, l.license_type, l.status,
              l.max_members, l.expires_at, l.activated_at, l.created_at, l.updated_at,
              w.family_name,
              (SELECT string_agg(COALESCE(u.username, u.email, u.display_name), ', ' ORDER BY wm.joined_at ASC)
               FROM workspace_members wm JOIN users u ON u.id = wm.user_id WHERE wm.workspace_id = w.id) AS member_usernames
       FROM licenses l
       LEFT JOIN workspaces w ON w.license_id = l.id
       WHERE ($1::text IS NULL OR l.license_key ILIKE $1 OR COALESCE(l.owner_email, '') ILIKE $1 OR COALESCE(l.spouse_email, '') ILIKE $1 OR COALESCE(w.family_name, '') ILIKE $1)
         AND ($2::text IS NULL OR l.status = $2)
       ORDER BY l.created_at DESC
       LIMIT 200`,
      [pattern, statusFilter]
    );
    return res.json({ ok: true, licenses: rows });
  } catch (err) {
    return next(err);
  }
});

// GET /api/admin/licenses/:id/history
router.get('/licenses/:id/history', async (req, res, next) => {
  try {
    const licenseId = String(req.params.id || '').trim();
    if (!UUID_RE.test(licenseId)) {
      return res.status(400).json({ ok: false, error: 'Format ID lisensi tidak valid.' });
    }
    const { rows } = await pool.query(
      `SELECT a.id, a.action, a.metadata, a.created_at, u.email AS actor_email
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_user_id
       WHERE a.metadata->>'licenseId' = $1
       ORDER BY a.created_at DESC
       LIMIT 50`,
      [licenseId]
    );
    return res.json({ ok: true, history: rows });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/admin/licenses/:id/status
router.patch('/licenses/:id/status', requireCsrf, async (req, res, next) => {
  try {
    const licenseId = String(req.params.id || '').trim();
    const nextStatus = String((req.body && req.body.status) || '').trim().toLowerCase();

    if (!UUID_RE.test(licenseId)) {
      return res.status(400).json({ ok: false, error: 'Format ID lisensi tidak valid.' });
    }
    if (!ALLOWED_LICENSE_STATUSES.has(nextStatus)) {
      return res.status(400).json({
        ok: false,
        error: 'Status harus salah satu dari: pending, active, suspended, revoked.'
      });
    }

    const { rows } = await pool.query(
      `UPDATE licenses
       SET status = $2,
           activated_at = CASE WHEN $2 = 'active' AND activated_at IS NULL THEN NOW() ELSE activated_at END,
           expires_at = CASE WHEN license_type = 'lifetime' THEN NULL ELSE expires_at END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, license_key, owner_email, spouse_email, license_type, status, max_members, expires_at, activated_at, updated_at`,
      [licenseId, nextStatus]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Lisensi tidak ditemukan.' });
    }

    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, metadata, ip_address)
       VALUES ($1, 'admin.license.status_change', $2::jsonb, $3)`,
      [req.user.id, JSON.stringify({ licenseId, licenseKey: rows[0].license_key, status: nextStatus }), req.ip || null]
    );

    let mailRes = { ok: true, skipped: true };
    if (rows[0].owner_email) {
      mailRes = await mailer.sendLicenseNotification({
        to: rows[0].owner_email,
        status: nextStatus,
        licenseKey: rows[0].license_key
      });
    }

    return res.json({
      ok: true,
      emailDispatched: Boolean(mailRes.ok && !mailRes.skipped),
      license: rows[0]
    });
  } catch (err) {
    return next(err);
  }
});

// 4. PURCHASE ORDER MANAGEMENT
// GET /api/admin/orders?q=&status=
router.get('/orders', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const status = String(req.query.status || '').trim().toLowerCase();
    const pattern = q ? `%${q}%` : null;
    const allowedOrderStatuses = new Set(['pending', 'paid', 'refunded', 'cancelled']);
    const statusFilter = allowedOrderStatuses.has(status) ? status : null;

    const { rows } = await pool.query(
      `SELECT o.id, o.order_code, o.buyer_email, o.buyer_name, o.amount_idr,
              o.payment_status, o.payment_provider, o.paid_at, o.notes, o.created_at,
              l.id AS license_id, l.license_key, l.status AS license_status
       FROM purchase_orders o
       LEFT JOIN licenses l ON l.order_id = o.id
       WHERE ($1::text IS NULL OR o.order_code ILIKE $1 OR o.buyer_email ILIKE $1 OR o.buyer_name ILIKE $1)
         AND ($2::text IS NULL OR o.payment_status = $2)
       ORDER BY o.created_at DESC
       LIMIT 200`,
      [pattern, statusFilter]
    );
    return res.json({ ok: true, orders: rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/admin/orders
router.post('/orders', requireCsrf, async (req, res, next) => {
  try {
    const buyerEmail = normalizeEmail(req.body && req.body.buyerEmail);
    const buyerName = String((req.body && req.body.buyerName) || '').trim().slice(0, 120);
    const amountIdr = Math.max(0, Math.round(Number(req.body && req.body.amountIdr) || 0));
    const paymentProvider = String((req.body && req.body.paymentProvider) || 'manual').trim().slice(0, 60);
    const notes = String((req.body && req.body.notes) || '').trim().slice(0, 300);
    const rawCode = String((req.body && req.body.orderCode) || '').trim().toUpperCase().slice(0, 40);
    const orderCode = rawCode || `ORD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    if (!isValidEmail(buyerEmail)) {
      return res.status(400).json({ ok: false, error: 'Email pembeli tidak valid.' });
    }

    const { rows } = await pool.query(
      `INSERT INTO purchase_orders (order_code, buyer_email, buyer_name, amount_idr, payment_status, payment_provider, notes)
       VALUES ($1, $2, $3, $4, 'pending', $5, $6)
       RETURNING id, order_code, buyer_email, buyer_name, amount_idr, payment_status, payment_provider, created_at`,
      [orderCode, buyerEmail, buyerName, amountIdr, paymentProvider, notes]
    );

    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, metadata, ip_address)
       VALUES ($1, 'admin.order.create', $2::jsonb, $3)`,
      [req.user.id, JSON.stringify({ orderId: rows[0].id, orderCode, buyerEmail, amountIdr }), req.ip || null]
    );

    return res.status(201).json({ ok: true, order: rows[0] });
  } catch (err) {
    if (err && err.code === '23505') {
      return res.status(409).json({ ok: false, error: 'Nomor pesanan sudah terdaftar.' });
    }
    return next(err);
  }
});

// POST /api/admin/orders/:id/verify (Manual payment verification + atomic lifetime license activation; blocks double verify)
router.post('/orders/:id/verify', requireCsrf, async (req, res, next) => {
  const orderId = String(req.params.id || '').trim();
  if (!UUID_RE.test(orderId)) {
    return res.status(400).json({ ok: false, error: 'Format ID pesanan tidak valid.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const orderRes = await client.query(
      'SELECT * FROM purchase_orders WHERE id = $1 FOR UPDATE',
      [orderId]
    );
    if (orderRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ ok: false, error: 'Pesanan tidak ditemukan.' });
    }

    const order = orderRes.rows[0];
    if (order.payment_status === 'paid') {
      await client.query('ROLLBACK');
      return res.status(409).json({ ok: false, error: 'Pesanan ini sudah diverifikasi sebelumnya (aktivasi ganda dicegah).' });
    }
    if (order.payment_status === 'cancelled' || order.payment_status === 'refunded') {
      await client.query('ROLLBACK');
      return res.status(400).json({ ok: false, error: `Pesanan berstatus ${order.payment_status} tidak dapat diverifikasi.` });
    }

    // Also guard against a license already bound to this order
    const boundLic = await client.query('SELECT id FROM licenses WHERE order_id = $1 LIMIT 1', [orderId]);
    if (boundLic.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ ok: false, error: 'Lisensi untuk pesanan ini sudah aktif sebelumnya.' });
    }

    const updOrder = await client.query(
      `UPDATE purchase_orders
       SET payment_status = 'paid', paid_at = NOW()
       WHERE id = $1
       RETURNING id, order_code, buyer_email, buyer_name, amount_idr, payment_status, paid_at`,
      [orderId]
    );

    // Activate existing license for buyer_email (if user already registered) or create new active lifetime license
    const existingLic = await client.query(
      'SELECT id FROM licenses WHERE owner_email = $1 ORDER BY created_at DESC LIMIT 1 FOR UPDATE',
      [order.buyer_email]
    );

    let license;
    if (existingLic.rows.length > 0) {
      const updLic = await client.query(
        `UPDATE licenses
         SET order_id = COALESCE(order_id, $2),
             status = 'active',
             activated_at = COALESCE(activated_at, NOW()),
             expires_at = NULL,
             updated_at = NOW()
         WHERE id = $1
         RETURNING id, license_key, owner_email, status, license_type, max_members, expires_at, activated_at`,
        [existingLic.rows[0].id, orderId]
      );
      license = updLic.rows[0];
    } else {
      const insLic = await client.query(
        `INSERT INTO licenses (license_key, order_id, owner_email, license_type, status, max_members, expires_at, activated_at)
         VALUES ($1, $2, $3, 'lifetime', 'active', 2, NULL, NOW())
         RETURNING id, license_key, owner_email, status, license_type, max_members, expires_at, activated_at`,
        [generateLicenseKey(), orderId, order.buyer_email]
      );
      license = insLic.rows[0];
    }

    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, metadata, ip_address)
       VALUES ($1, 'admin.order.verify', $2::jsonb, $3)`,
      [
        req.user.id,
        JSON.stringify({ orderId, orderCode: order.order_code, licenseId: license.id, licenseKey: license.license_key }),
        req.ip || null
      ]
    );

    await client.query('COMMIT');

    const mailRes = await mailer.sendLicenseNotification({
      to: license.owner_email,
      displayName: order.buyer_name,
      status: 'active',
      licenseKey: license.license_key
    });

    return res.json({
      ok: true,
      emailDispatched: Boolean(mailRes.ok && !mailRes.skipped),
      order: updOrder.rows[0],
      license
    });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    return next(err);
  } finally {
    client.release();
  }
});

// PATCH /api/admin/orders/:id/cancel
router.patch('/orders/:id/cancel', requireCsrf, async (req, res, next) => {
  try {
    const orderId = String(req.params.id || '').trim();
    if (!UUID_RE.test(orderId)) {
      return res.status(400).json({ ok: false, error: 'Format ID pesanan tidak valid.' });
    }
    const { rows } = await pool.query(
      `UPDATE purchase_orders
       SET payment_status = 'cancelled'
       WHERE id = $1 AND payment_status = 'pending'
       RETURNING id, order_code, payment_status`,
      [orderId]
    );
    if (rows.length === 0) {
      return res.status(409).json({ ok: false, error: 'Pesanan tidak ditemukan atau sudah dibayar/dibatalkan.' });
    }
    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, metadata, ip_address)
       VALUES ($1, 'admin.order.cancel', $2::jsonb, $3)`,
      [req.user.id, JSON.stringify({ orderId, orderCode: rows[0].order_code }), req.ip || null]
    );
    return res.json({ ok: true, order: rows[0] });
  } catch (err) {
    return next(err);
  }
});

// 5. FAMILY WORKSPACE MANAGEMENT
// GET /api/admin/families?q=
router.get('/families', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const pattern = q ? `%${q}%` : null;

    const { rows } = await pool.query(
      `SELECT w.id, w.family_name, w.revision, w.created_at, w.updated_at,
              l.license_key, l.owner_email, l.spouse_email, l.status AS license_status,
              (SELECT count(*)::int FROM workspace_members wm WHERE wm.workspace_id = w.id) AS member_count
       FROM workspaces w
       LEFT JOIN licenses l ON l.id = w.license_id
       WHERE ($1::text IS NULL OR w.family_name ILIKE $1 OR COALESCE(l.owner_email, '') ILIKE $1 OR COALESCE(l.spouse_email, '') ILIKE $1)
       ORDER BY w.updated_at DESC
       LIMIT 200`,
      [pattern]
    );
    return res.json({ ok: true, families: rows });
  } catch (err) {
    return next(err);
  }
});

// 5. ADMIN PASSWORD RESET MANAGEMENT
// GET /api/admin/password-reset-requests
router.get('/password-reset-requests', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT r.id, r.user_id, r.username, r.note, r.status, r.created_at, r.handled_at,
              u.display_name, u.account_role
       FROM password_reset_requests r
       LEFT JOIN users u ON u.id = r.user_id
       ORDER BY CASE r.status WHEN 'pending' THEN 1 ELSE 2 END, r.created_at DESC
       LIMIT 100`
    );
    return res.json({ ok: true, requests: rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/admin/users/:id/reset-password (Sets temporary scrypt hash, revokes ALL sessions, logs audit without password)
router.post('/users/:id/reset-password', requireCsrf, async (req, res, next) => {
  const userId = String(req.params.id || '').trim();
  const newPassword = String((req.body && req.body.newPassword) || '');

  if (!UUID_RE.test(userId)) {
    return res.status(400).json({ ok: false, error: 'Format ID pengguna tidak valid.' });
  }
  const pwCheck = validatePasswordStrength(newPassword);
  if (!pwCheck.ok) {
    return res.status(400).json({ ok: false, error: pwCheck.error });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const newHash = await hashPassword(newPassword);
    const upd = await client.query(
      `UPDATE users
       SET password_hash = $2, must_change_password = true, updated_at = NOW()
       WHERE id = $1
       RETURNING id, username, display_name`,
      [userId, newHash]
    );
    if (upd.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ ok: false, error: 'Pengguna tidak ditemukan.' });
    }
    await client.query(
      'UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
      [userId]
    );
    await client.query(
      `UPDATE password_reset_requests
       SET status = 'completed', handled_by = $2, handled_at = NOW()
       WHERE user_id = $1 AND status = 'pending'`,
      [userId, req.user.id]
    );
    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, metadata, ip_address)
       VALUES ($1, 'admin.user.reset_password', $2::jsonb, $3)`,
      [req.user.id, JSON.stringify({ targetUserId: userId, targetUsername: upd.rows[0].username }), req.ip || null]
    );
    await client.query('COMMIT');
    return res.json({
      ok: true,
      message: `Password untuk akun "${upd.rows[0].username || upd.rows[0].display_name}" berhasil direset. Semua sesi lama telah dicabut.`
    });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    return next(err);
  } finally {
    client.release();
  }
});

// 6. AUDIT LOGS
// GET /api/admin/audit-logs?limit=
router.get('/audit-logs', async (req, res, next) => {
  try {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const { rows } = await pool.query(
      `SELECT a.id, a.action, a.metadata, a.workspace_id, a.ip_address, a.created_at,
              u.email AS actor_email, u.display_name AS actor_name
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_user_id
       ORDER BY a.created_at DESC
       LIMIT $1`,
      [limit]
    );
    return res.json({ ok: true, logs: rows });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
