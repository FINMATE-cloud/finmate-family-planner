-- ============================================================================
-- FINMATE – Self-Hosted PostgreSQL Database Schema (Phase 1 Foundation)
-- Zero Supabase / Firebase dependencies. Standard PostgreSQL 14+.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. USERS (Accounts with password hash, email verification, & admin role)
-- ----------------------------------------------------------------------------
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  display_name text not null default '',
  account_role text not null default 'user' check (account_role in ('user', 'admin')),
  email_verified_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_users_email_lower check (email = lower(trim(email)))
);

-- 2. PURCHASE ORDERS (Commercial order tracking for Lifetime Licenses)
-- ----------------------------------------------------------------------------
create table if not exists purchase_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  buyer_email text not null,
  buyer_name text not null default '',
  amount_idr bigint not null default 0 check (amount_idr >= 0),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'refunded', 'cancelled')),
  payment_provider text not null default 'manual',
  paid_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default now(),
  constraint chk_order_email_lower check (buyer_email = lower(trim(buyer_email)))
);

-- 3. LICENSES (Lifetime License bound to authorized family emails)
-- ----------------------------------------------------------------------------
create table if not exists licenses (
  id uuid primary key default gen_random_uuid(),
  license_key text not null unique,
  order_id uuid references purchase_orders(id) on delete set null,
  owner_email text not null,
  spouse_email text,
  license_type text not null default 'lifetime' check (license_type in ('lifetime')),
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended', 'revoked')),
  max_members integer not null default 2 check (max_members between 1 and 2),
  expires_at timestamptz default null,
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_lifetime_no_expiry check (license_type <> 'lifetime' or expires_at is null),
  constraint chk_license_owner_lower check (owner_email = lower(trim(owner_email))),
  constraint chk_license_spouse_lower check (spouse_email is null or spouse_email = lower(trim(spouse_email)))
);

-- 4. WORKSPACES (Isolated Family Workspace with optimistic revision control)
-- ----------------------------------------------------------------------------
create table if not exists workspaces (
  id uuid primary key default gen_random_uuid(),
  license_id uuid unique references licenses(id) on delete restrict,
  family_name text not null,
  schema_version integer not null default 1,
  revision bigint not null default 1,
  data jsonb not null default '{}'::jsonb,
  created_by uuid not null references users(id) on delete restrict,
  updated_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. WORKSPACE MEMBERS (Max 1 Husband & Max 1 Wife per Family Workspace)
-- ----------------------------------------------------------------------------
create table if not exists workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('husband', 'wife')),
  display_name text not null default '',
  joined_at timestamptz not null default now(),
  constraint uq_workspace_role unique (workspace_id, role),
  constraint uq_workspace_user unique (workspace_id, user_id)
);

-- 6. INVITATIONS (Single-use expiring couple invitation codes)
-- ----------------------------------------------------------------------------
create table if not exists invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  invite_code text not null unique,
  invited_email text,
  invited_role text not null check (invited_role in ('husband', 'wife')),
  created_by uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  used_by uuid references users(id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  constraint chk_invite_email_lower check (invited_email is null or invited_email = lower(trim(invited_email)))
);

-- 7. SESSIONS (Server-side session store for secure HttpOnly cookies)
-- ----------------------------------------------------------------------------
create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  session_token_hash text not null unique,
  user_id uuid not null references users(id) on delete cascade,
  ip_address text,
  user_agent text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- 8. AUDIT LOGS (Security & administrative traceability)
-- ----------------------------------------------------------------------------
create table if not exists audit_logs (
  id bigserial primary key,
  actor_user_id uuid references users(id) on delete set null,
  workspace_id uuid references workspaces(id) on delete set null,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);

-- 9. AUTH TOKENS (Hashed single-use tokens for email verification & reset)
-- ----------------------------------------------------------------------------
create table if not exists auth_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_type text not null check (token_type in ('email_verification', 'password_reset')),
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- INDEXES
-- ----------------------------------------------------------------------------
create index if not exists idx_licenses_owner_email on licenses(owner_email);
create index if not exists idx_licenses_spouse_email on licenses(spouse_email);
create index if not exists idx_workspace_members_user on workspace_members(user_id);
create index if not exists idx_invitations_workspace on invitations(workspace_id);
create index if not exists idx_sessions_user on sessions(user_id);
create index if not exists idx_sessions_expires on sessions(expires_at);
create index if not exists idx_audit_logs_workspace on audit_logs(workspace_id, created_at desc);
create index if not exists idx_auth_tokens_user_type on auth_tokens(user_id, token_type);
create index if not exists idx_auth_tokens_expires on auth_tokens(expires_at);
