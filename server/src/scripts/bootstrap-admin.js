'use strict';

/* ==========================================================================
   FINMATE – One-Time Secure Admin Bootstrap CLI
   Usage (pass credentials via environment variables only, never hardcode):
     ADMIN_EMAIL=admin@domain.com ADMIN_PASSWORD=StrongPass123 node src/scripts/bootstrap-admin.js
   ========================================================================== */

const { pool } = require('../db/pool');
const {
  hashPassword,
  generateLicenseKey,
  normalizeEmail,
  isValidEmail,
  validatePasswordStrength
} = require('../utils/security');

async function main() {
  const email = normalizeEmail(process.env.ADMIN_EMAIL);
  const password = String(process.env.ADMIN_PASSWORD || '');
  const displayName = String(process.env.ADMIN_NAME || 'Admin FINMATE').trim();

  if (!isValidEmail(email)) {
    console.error('Error: ADMIN_EMAIL env var wajib diisi dengan email valid.');
    process.exit(1);
  }
  const pwCheck = validatePasswordStrength(password);
  if (!pwCheck.ok) {
    console.error('Error: ADMIN_PASSWORD tidak memenuhi syarat -', pwCheck.error);
    process.exit(1);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const passwordHash = await hashPassword(password);

    const existing = await client.query('SELECT id, account_role FROM users WHERE email = $1 LIMIT 1', [email]);
    let adminId;

    if (existing.rows.length > 0) {
      if (existing.rows[0].account_role !== 'admin') {
        await client.query('ROLLBACK');
        console.error('Error: Email tersebut sudah terdaftar sebagai pengguna biasa. Gunakan email admin baru agar akun pengguna tidak diubah.');
        process.exit(1);
      }
      const upd = await client.query(
        `UPDATE users
         SET password_hash = $2, display_name = $3, is_active = true, updated_at = NOW()
         WHERE email = $1
         RETURNING id`,
        [email, passwordHash, displayName]
      );
      adminId = upd.rows[0].id;
    } else {
      const ins = await client.query(
        `INSERT INTO users (email, password_hash, display_name, account_role, email_verified_at)
         VALUES ($1, $2, $3, 'admin', NOW())
         RETURNING id`,
        [email, passwordHash, displayName]
      );
      adminId = ins.rows[0].id;
    }

    // Ensure admin also has an active lifetime license
    const lic = await client.query('SELECT id FROM licenses WHERE owner_email = $1 LIMIT 1', [email]);
    if (lic.rows.length === 0) {
      await client.query(
        `INSERT INTO licenses (license_key, owner_email, license_type, status, max_members, expires_at, activated_at)
         VALUES ($1, $2, 'lifetime', 'active', 2, NULL, NOW())`,
        [generateLicenseKey(), email]
      );
    } else {
      await client.query(
        `UPDATE licenses SET status = 'active', activated_at = COALESCE(activated_at, NOW()), expires_at = NULL WHERE id = $1`,
        [lic.rows[0].id]
      );
    }

    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, metadata)
       VALUES ($1, 'admin.bootstrap', $2::jsonb)`,
      [adminId, JSON.stringify({ email })]
    );

    await client.query('COMMIT');
    console.log('Admin bootstrap selesai untuk:', email);
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    console.error('Admin bootstrap gagal:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
