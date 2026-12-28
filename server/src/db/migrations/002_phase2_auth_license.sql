-- ============================================================================
-- FINMATE – Migration 002: Phase 2 Auth & Lifetime License Schema Alignment
-- Non-destructive migration: adds expires_at NULL and 'pending' license status
-- ============================================================================

alter table licenses
  add column if not exists expires_at timestamptz default null;

alter table licenses
  alter column status set default 'pending';

do $$
declare
  v_conname text;
begin
  -- Drop old status check constraint if it does not include 'pending'
  select c.conname into v_conname
  from pg_constraint c
  where c.conrelid = 'licenses'::regclass
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) like '%status%'
    and pg_get_constraintdef(c.oid) not like '%pending%';

  if v_conname is not null then
    execute format('alter table licenses drop constraint %I', v_conname);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'licenses'::regclass and conname = 'chk_licenses_status_v2'
  ) then
    alter table licenses
      add constraint chk_licenses_status_v2
      check (status in ('pending', 'active', 'suspended', 'revoked'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'licenses'::regclass and conname = 'chk_lifetime_no_expiry'
  ) then
    alter table licenses
      add constraint chk_lifetime_no_expiry
      check (license_type <> 'lifetime' or expires_at is null);
  end if;
end $$;
