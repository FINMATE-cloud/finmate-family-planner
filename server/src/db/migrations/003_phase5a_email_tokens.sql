-- ============================================================================
-- FINMATE – Migration 003: Phase 5A Transactional Email Tokens
-- Stores ONLY SHA-256 hashed tokens for email verification & password reset
-- ============================================================================

create table if not exists auth_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_type text not null check (token_type in ('email_verification', 'password_reset')),
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_auth_tokens_user_type on auth_tokens(user_id, token_type);
create index if not exists idx_auth_tokens_expires on auth_tokens(expires_at);
