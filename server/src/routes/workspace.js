'use strict';

const express = require('express');
const { pool } = require('../db/pool');
const { requireAuth, requireCsrf, requireActiveLicense } = require('../middleware/auth');

const router = express.Router();

const VALID_ROLES = new Set(['husband', 'wife']);

async function getWorkspaceForUser(userId, userEmail) {
  const memRes = await pool.query(
    `SELECT wm.workspace_id, wm.role, wm.display_name, wm.joined_at,
            w.family_name, w.schema_version, w.revision, w.data, w.license_id, w.updated_at,
            l.owner_email, l.spouse_email, l.status AS license_status
     FROM workspace_members wm
     JOIN workspaces w ON w.id = wm.workspace_id
     LEFT JOIN licenses l ON l.id = w.license_id
     WHERE wm.user_id = $1
     LIMIT 1`,
    [userId]
  );

  if (memRes.rows.length === 0) return null;
  const row = memRes.rows[0];

  const membersRes = await pool.query(
    `SELECT wm.user_id, wm.role, wm.display_name, wm.joined_at, u.username, u.email
     FROM workspace_members wm
     JOIN users u ON u.id = wm.user_id
     WHERE wm.workspace_id = $1
     ORDER BY wm.joined_at ASC`,
    [row.workspace_id]
  );

  return {
    workspaceId: row.workspace_id,
    familyName: row.family_name,
    schemaVersion: row.schema_version,
    revision: Number(row.revision) || 1,
    data: row.data || {},
    updatedAt: row.updated_at,
    myRole: row.role,
    myDisplayName: row.display_name,
    isOwner: Boolean(!row.owner_email || row.owner_email === userEmail || row.role === 'husband'),
    spouseEmail: row.spouse_email || null,
    members: membersRes.rows
  };
}

// GET /api/workspace
router.get('/', requireAuth, requireActiveLicense, async (req, res, next) => {
  try {
    const ws = await getWorkspaceForUser(req.user.id, req.user.email);
    if (!ws) {
      return res.json({
        ok: true,
        hasWorkspace: false,
        isOwner: req.license.owner_email === req.user.email
      });
    }
    return res.json({
      ok: true,
      hasWorkspace: true,
      workspace: ws
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/workspace (Owner creates the single family workspace for their active license)
router.post('/', requireAuth, requireActiveLicense, requireCsrf, async (req, res, next) => {
  const familyName = String((req.body && req.body.familyName) || '').trim().slice(0, 120);
  const role = String((req.body && req.body.role) || 'husband').trim().toLowerCase();
  const displayName = String((req.body && req.body.displayName) || req.user.displayName || '').trim().slice(0, 120);
  const initialData = req.body && typeof req.body.data === 'object' && req.body.data !== null ? req.body.data : {};

  if (!familyName) {
    return res.status(400).json({ ok: false, error: 'Nama keluarga wajib diisi.' });
  }
  if (!VALID_ROLES.has(role)) {
    return res.status(400).json({ ok: false, error: 'Peran harus husband atau wife.' });
  }
  if (req.license.owner_email && req.user.email && req.license.owner_email !== req.user.email) {
    return res.status(403).json({ ok: false, error: 'Hanya pemilik lisensi yang dapat membuat workspace keluarga.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existingWs = await client.query(
      'SELECT id FROM workspaces WHERE license_id = $1 LIMIT 1',
      [req.license.id]
    );
    if (existingWs.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ ok: false, error: 'Lisensi ini sudah memiliki family workspace.' });
    }

    const wsRes = await client.query(
      `INSERT INTO workspaces (license_id, family_name, schema_version, revision, data, created_by, updated_by)
       VALUES ($1, $2, 1, 1, $3::jsonb, $4, $4)
       RETURNING id`,
      [req.license.id, familyName, JSON.stringify(initialData), req.user.id]
    );
    const workspaceId = wsRes.rows[0].id;

    await client.query(
      `INSERT INTO workspace_members (workspace_id, user_id, role, display_name)
       VALUES ($1, $2, $3, $4)`,
      [workspaceId, req.user.id, role, displayName]
    );

    await client.query(
      `INSERT INTO audit_logs (actor_user_id, workspace_id, action, metadata, ip_address)
       VALUES ($1, $2, 'workspace.create', $3::jsonb, $4)`,
      [req.user.id, workspaceId, JSON.stringify({ role }), req.ip || null]
    );

    await client.query('COMMIT');

    const created = await getWorkspaceForUser(req.user.id, req.user.email);
    return res.status(201).json({ ok: true, workspace: created });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    if (err && err.code === '23505') {
      return res.status(409).json({ ok: false, error: 'Workspace untuk lisensi ini sudah ada.' });
    }
    return next(err);
  } finally {
    client.release();
  }
});

// PUT /api/workspace (Optimistic concurrency update via revision)
router.put('/', requireAuth, requireActiveLicense, requireCsrf, async (req, res, next) => {
  const expectedRevision = Number(req.body && req.body.expectedRevision);
  const data = req.body && req.body.data;
  const familyName = req.body && req.body.familyName ? String(req.body.familyName).trim().slice(0, 120) : null;

  if (!Number.isInteger(expectedRevision) || expectedRevision < 1) {
    return res.status(400).json({ ok: false, error: 'expectedRevision tidak valid.' });
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return res.status(400).json({ ok: false, error: 'Payload data workspace harus berupa objek JSON.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const memRes = await client.query(
      'SELECT workspace_id FROM workspace_members WHERE user_id = $1 LIMIT 1',
      [req.user.id]
    );
    if (memRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ ok: false, error: 'Anda belum tergabung dalam workspace keluarga.' });
    }
    const workspaceId = memRes.rows[0].workspace_id;

    const lockRes = await client.query(
      'SELECT id, revision, data, family_name, updated_at FROM workspaces WHERE id = $1 FOR UPDATE',
      [workspaceId]
    );
    if (lockRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ ok: false, error: 'Workspace tidak ditemukan.' });
    }

    const current = lockRes.rows[0];
    const currentRev = Number(current.revision);

    if (currentRev !== expectedRevision) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        ok: false,
        conflict: true,
        error: 'Konflik sinkronisasi: data telah diperbarui oleh pasangan Anda.',
        serverRevision: currentRev,
        serverData: current.data,
        updatedAt: current.updated_at
      });
    }

    const nextRevision = currentRev + 1;
    const updRes = await client.query(
      `UPDATE workspaces
       SET data = $2::jsonb,
           family_name = COALESCE($3, family_name),
           revision = $4,
           updated_by = $5,
           updated_at = NOW()
       WHERE id = $1
       RETURNING revision, updated_at`,
      [workspaceId, JSON.stringify(data), familyName, nextRevision, req.user.id]
    );

    await client.query(
      `INSERT INTO audit_logs (actor_user_id, workspace_id, action, metadata, ip_address)
       VALUES ($1, $2, 'workspace.update', $3::jsonb, $4)`,
      [req.user.id, workspaceId, JSON.stringify({ revision: nextRevision }), req.ip || null]
    );

    await client.query('COMMIT');

    return res.json({
      ok: true,
      revision: Number(updRes.rows[0].revision),
      updatedAt: updRes.rows[0].updated_at
    });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    return next(err);
  } finally {
    client.release();
  }
});

module.exports = {
  router,
  getWorkspaceForUser
};
