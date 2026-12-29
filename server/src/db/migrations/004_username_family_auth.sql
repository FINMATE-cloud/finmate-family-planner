-- ============================================================================
-- FINMATE – Migration 004: Family Username Auth & Admin Password Reset
-- Idempotent & backward-compatible. Does NOT drop email or any legacy data.
-- ============================================================================

-- 1. Extend users table for username + direct license linkage
ALTER TABLE users ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS license_id uuid REFERENCES licenses(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false;

-- Allow new username-only accounts without requiring email
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;

-- Ensure lowercase trimmed username when provided
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_username_lower'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT chk_users_username_lower
      CHECK (username IS NULL OR username = lower(trim(username)));
  END IF;
END $$;

-- Unique index on username (allows NULL temporarily during backfill)
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username ON users (username) WHERE username IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_license_id ON users (license_id);

-- 2. Allow licenses.owner_email to be nullable for username-only family licenses
ALTER TABLE licenses ALTER COLUMN owner_email DROP NOT NULL;

-- 3. Password reset request queue for Admin-assisted recovery (no email needed)
CREATE TABLE IF NOT EXISTS password_reset_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  username text NOT NULL,
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'rejected')),
  handled_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  handled_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_pwd_reset_requests_status ON password_reset_requests (status, created_at DESC);

-- 4. Safe deterministic backfill for legacy accounts (preserves existing emails & links)
UPDATE users u
SET license_id = (
  SELECT l.id FROM licenses l
  WHERE l.owner_email = u.email OR l.spouse_email = u.email
  ORDER BY CASE l.status WHEN 'active' THEN 1 WHEN 'pending' THEN 2 WHEN 'suspended' THEN 3 ELSE 4 END,
           l.created_at DESC
  LIMIT 1
)
WHERE u.license_id IS NULL AND u.email IS NOT NULL;

-- Backfill unique usernames from email prefix for any legacy user missing username
DO $$
DECLARE
  rec RECORD;
  base_un text;
  candidate text;
  suffix int;
BEGIN
  FOR rec IN SELECT id, email FROM users WHERE username IS NULL AND email IS NOT NULL ORDER BY created_at ASC LOOP
    base_un := regexp_replace(lower(split_part(rec.email, '@', 1)), '[^a-z0-9._-]', '', 'g');
    IF length(base_un) < 3 THEN
      base_un := 'user_' || substr(replace(rec.id::text, '-', ''), 1, 6);
    END IF;
    base_un := substr(base_un, 1, 28);
    candidate := base_un;
    suffix := 1;
    WHILE EXISTS (SELECT 1 FROM users WHERE username = candidate) LOOP
      candidate := substr(base_un, 1, 24) || '_' || suffix::text;
      suffix := suffix + 1;
    END LOOP;
    UPDATE users SET username = candidate WHERE id = rec.id;
  END LOOP;
END $$;
