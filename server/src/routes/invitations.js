'use strict';

const crypto = require('crypto');
const express = require('express');
const { pool } = require('../db/pool');
const { requireAuth, requireCsrf, requireActiveLicense } = require('../middleware/auth');
const { normalizeEmail, isValidEmail } = require('../utils/security');
const { getWorkspaceForUser } = require('./workspace');
const mailer = require('../services/mailer');

const router = express.Router();

function generateInviteCode() {
  const hex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `FM-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

// POST /api/invitations (Owner invites spouse by email -> single-use 7-day code)
router.post('/', requireAuth, requireActiveLicense, requireCsrf, async (req, res, next) => {
  const spouseEmail = normalizeEmail(req.body && req.body.spouseEmail);
  if (!isValidEmail(spouseEmail)) {
    return res.status(400).json({ ok: false, error: 'Masukkan email pasangan yang valid.' });
  }
  if (spouseEmail === req.user.email) {
    return res.status(400).json({ ok: false, error: 'Email pasangan tidak boleh sama dengan email Anda.' });
  }
  if (req.license.owner_email !== req.user.email) {
    return res.status(403).json({ ok: false, error: 'Hanya pemilik lisensi yang dapat mengundang pasangan.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const memRes = await client.query(
      `SELECT wm.workspace_id, wm.role, w.family_name
       FROM workspace_members wm
       JOIN workspaces w ON w.id = wm.workspace_id
       WHERE wm.user_id = $1 LIMIT 1`,
      [req.user.id]
    );
    if (memRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ ok: false, error: 'Buat family workspace terlebih dahulu sebelum mengundang pasangan.' });
    }

    const { workspace_id: workspaceId, role: ownerRole, family_name: familyName } = memRes.rows[0];
    const targetRole = ownerRole === 'husband' ? 'wife' : 'husband';

    const countRes = await client.query(
      'SELECT count(*)::int AS cnt FROM workspace_members WHERE workspace_id = $1',
      [workspaceId]
    );
    if (countRes.rows[0].cnt >= 2) {
      await client.query('ROLLBACK');
      return res.status(409).json({ ok: false, error: 'Workspace sudah memiliki maksimal 2 anggota (Suami & Istri).' });
    }

    // Bind invited spouse email to owner's lifetime license
    await client.query(
      'UPDATE licenses SET spouse_email = $2, updated_at = NOW() WHERE id = $1',
      [req.license.id, spouseEmail]
    );

    // Invalidate previous unused invitations for this workspace
    await client.query(
      'DELETE FROM invitations WHERE workspace_id = $1 AND used_at IS NULL',
      [workspaceId]
    );

    const inviteCode = generateInviteCode();
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000);

    await client.query(
      `INSERT INTO invitations (workspace_id, invite_code, invited_email, invited_role, created_by, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [workspaceId, inviteCode, spouseEmail, targetRole, req.user.id, expiresAt]
    );

    // Do NOT log inviteCode in audit_logs or public logs
    await client.query(
      `INSERT INTO audit_logs (actor_user_id, workspace_id, action, metadata, ip_address)
       VALUES ($1, $2, 'invitation.create', $3::jsonb, $4)`,
      [req.user.id, workspaceId, JSON.stringify({ invitedRole: targetRole, expiresAt }), req.ip || null]
    );

    await client.query('COMMIT');

    const mailRes = await mailer.sendCoupleInvitation({
      to: spouseEmail,
      inviterName: req.user.displayName || req.user.email,
      familyName,
      inviteCode,
      invitedRole: targetRole
    });

    return res.status(201).json({
      ok: true,
      emailDispatched: Boolean(mailRes.ok && !mailRes.skipped),
      invitation: {
        inviteCode,
        invitedEmail: spouseEmail,
        invitedRole: targetRole,
        expiresAt
      }
    });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    return next(err);
  } finally {
    client.release();
  }
});

// POST /api/invitations/accept (Authenticated spouse accepts single-use invite matching their email)
router.post('/accept', requireAuth, requireCsrf, async (req, res, next) => {
  const inviteCode = String((req.body && req.body.inviteCode) || '').trim().toUpperCase();
  const displayName = String((req.body && req.body.displayName) || req.user.displayName || '').trim().slice(0, 120);

  if (!inviteCode || inviteCode.length < 6) {
    return res.status(400).json({ ok: false, error: 'Kode undangan tidak valid.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const invRes = await client.query(
      `SELECT i.id, i.workspace_id, i.invited_email, i.invited_role, i.expires_at, i.used_at,
              w.license_id, l.status AS license_status
       FROM invitations i
       JOIN workspaces w ON w.id = i.workspace_id
       JOIN licenses l ON l.id = w.license_id
       WHERE i.invite_code = $1
       FOR UPDATE OF i`,
      [inviteCode]
    );

    if (invRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ ok: false, error: 'Kode undangan tidak ditemukan.' });
    }

    const inv = invRes.rows[0];
    if (inv.used_at) {
      await client.query('ROLLBACK');
      return res.status(409).json({ ok: false, error: 'Kode undangan sudah digunakan.' });
    }
    if (new Date(inv.expires_at) <= new Date()) {
      await client.query('ROLLBACK');
      return res.status(410).json({ ok: false, error: 'Kode undangan sudah kedaluwarsa.' });
    }
    if (inv.license_status !== 'active') {
      await client.query('ROLLBACK');
      return res.status(403).json({ ok: false, error: 'Lisensi workspace tidak aktif.' });
    }
    if (!inv.invited_email || inv.invited_email !== req.user.email) {
      await client.query('ROLLBACK');
      return res.status(403).json({ ok: false, error: 'Kode undangan ini khusus untuk email pasangan yang diundang.' });
    }

    const existingMem = await client.query(
      'SELECT id FROM workspace_members WHERE user_id = $1 LIMIT 1',
      [req.user.id]
    );
    if (existingMem.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ ok: false, error: 'Akun Anda sudah tergabung di sebuah workspace.' });
    }

    const countRes = await client.query(
      'SELECT count(*)::int AS cnt FROM workspace_members WHERE workspace_id = $1',
      [inv.workspace_id]
    );
    if (countRes.rows[0].cnt >= 2) {
      await client.query('ROLLBACK');
      return res.status(409).json({ ok: false, error: 'Workspace sudah penuh (maksimal 2 anggota).' });
    }

    await client.query(
      `INSERT INTO workspace_members (workspace_id, user_id, role, display_name)
       VALUES ($1, $2, $3, $4)`,
      [inv.workspace_id, req.user.id, inv.invited_role, displayName]
    );

    await client.query(
      'UPDATE invitations SET used_by = $2, used_at = NOW() WHERE id = $1',
      [inv.id, req.user.id]
    );

    await client.query(
      `INSERT INTO audit_logs (actor_user_id, workspace_id, action, metadata, ip_address)
       VALUES ($1, $2, 'invitation.accept', $3::jsonb, $4)`,
      [req.user.id, inv.workspace_id, JSON.stringify({ role: inv.invited_role }), req.ip || null]
    );

    await client.query('COMMIT');

    const ws = await getWorkspaceForUser(req.user.id, req.user.email);
    return res.json({ ok: true, workspace: ws });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    if (err && err.code === '23505') {
      return res.status(409).json({ ok: false, error: 'Slot peran pasangan sudah terisi.' });
    }
    return next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
