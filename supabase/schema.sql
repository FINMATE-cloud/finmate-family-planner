-- ============================================================================
-- FINMATE – Family Goal Planner (Phase 6: Supabase Cloud Database & RLS)
-- Jalankan script ini di Supabase SQL Editor (Project > SQL Editor > New Query)
-- ============================================================================

-- 1. TABLES
-- ----------------------------------------------------------------------------

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  family_name text not null,
  schema_version integer not null default 1,
  revision bigint not null default 1,
  data jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('husband', 'wife')),
  display_name text not null default '',
  joined_at timestamptz not null default now(),
  -- Strictly enforce max 1 Husband and max 1 Wife per family workspace
  constraint uq_workspace_role unique (workspace_id, role),
  -- Prevent duplicate membership of the same user
  constraint uq_workspace_user unique (workspace_id, user_id)
);

create table if not exists public.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  invite_code text not null unique,
  invited_role text not null check (invited_role in ('husband', 'wife')),
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '7 days'),
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_workspace_members_user on public.workspace_members(user_id);
create index if not exists idx_workspace_members_ws on public.workspace_members(workspace_id);
create index if not exists idx_workspace_invitations_code on public.workspace_invitations(invite_code);

-- 2. EMAIL ALLOWLIST & SECURITY HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

create table if not exists public.allowed_emails (
  email text primary key,
  is_active boolean not null default true,
  role_hint text not null default 'member',
  notes text not null default '',
  added_at timestamptz not null default now(),
  constraint chk_allowed_email_normalized check (email = lower(trim(email)))
);

alter table public.allowed_emails enable row level security;
-- No public SELECT/INSERT/UPDATE/DELETE policies: managed exclusively by Admin (SQL Editor / service_role)

-- Single-email lookup RPC (returns boolean only; never exposes full allowlist)
create or replace function public.is_email_allowed(p_email text)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.allowed_emails
    where email = lower(trim(coalesce(p_email, '')))
      and is_active = true
  );
$$;

-- Checks that current authenticated user has BOTH confirmed email AND active allowlist entry
create or replace function public.is_current_user_authorized()
returns boolean
language sql
security definer
stable
set search_path = public, auth
as $$
  select exists (
    select 1
    from auth.users u
    join public.allowed_emails a
      on a.email = lower(trim(u.email))
     and a.is_active = true
    where u.id = auth.uid()
      and u.email_confirmed_at is not null
  );
$$;

-- Detailed authorization status for current signed-in user
create or replace function public.check_my_authorization()
returns jsonb
language plpgsql
security definer
stable
set search_path = public, auth
as $$
declare
  v_user record;
  v_allowed boolean := false;
begin
  if auth.uid() is null then
    return jsonb_build_object('authorized', false, 'email_confirmed', false, 'allowlisted', false);
  end if;

  select email, email_confirmed_at into v_user
  from auth.users
  where id = auth.uid();

  if not found then
    return jsonb_build_object('authorized', false, 'email_confirmed', false, 'allowlisted', false);
  end if;

  v_allowed := public.is_email_allowed(v_user.email);

  return jsonb_build_object(
    'authorized', (v_allowed and v_user.email_confirmed_at is not null),
    'email_confirmed', (v_user.email_confirmed_at is not null),
    'allowlisted', v_allowed
  );
end;
$$;

-- Enforce allowlist at auth.users INSERT level (blocks unauthorized signup at DB level)
create or replace function public.enforce_allowed_email_on_signup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_email_allowed(new.email) then
    raise exception 'Email % belum diizinkan oleh admin FINMATE.', coalesce(new.email, '');
  end if;
  return new;
end;
$$;

do $$
begin
  drop trigger if exists trg_finmate_enforce_allowlist on auth.users;
  create trigger trg_finmate_enforce_allowlist
    before insert on auth.users
    for each row
    execute function public.enforce_allowed_email_on_signup();
exception
  when insufficient_privilege then
    raise notice 'Skip auth.users trigger (insufficient_privilege); RPC & RLS allowlist enforcement remains active.';
end $$;

create or replace function public.is_workspace_member(p_workspace_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.is_current_user_authorized()
    and exists (
      select 1
      from public.workspace_members
      where workspace_id = p_workspace_id
        and user_id = auth.uid()
    );
$$;

-- 3. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invitations enable row level security;

-- Workspaces policies
drop policy if exists "Members can view own workspace" on public.workspaces;
create policy "Members can view own workspace"
  on public.workspaces for select
  using (public.is_workspace_member(id));

drop policy if exists "Members can update own workspace" on public.workspaces;
create policy "Members can update own workspace"
  on public.workspaces for update
  using (public.is_workspace_member(id))
  with check (public.is_workspace_member(id));

drop policy if exists "Authenticated user can create workspace" on public.workspaces;
create policy "Authenticated user can create workspace"
  on public.workspaces for insert
  with check (auth.uid() = created_by and public.is_current_user_authorized());

drop policy if exists "Creator can delete workspace" on public.workspaces;
create policy "Creator can delete workspace"
  on public.workspaces for delete
  using (auth.uid() = created_by);

-- Workspace members policies (membership creation is controlled via RPCs)
drop policy if exists "Members can view couple members" on public.workspace_members;
create policy "Members can view couple members"
  on public.workspace_members for select
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Members can update own display name" on public.workspace_members;
create policy "Members can update own display name"
  on public.workspace_members for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Workspace invitations policies (only current members can view/manage invites)
drop policy if exists "Members can view workspace invitations" on public.workspace_invitations;
create policy "Members can view workspace invitations"
  on public.workspace_invitations for select
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Members can delete workspace invitations" on public.workspace_invitations;
create policy "Members can delete workspace invitations"
  on public.workspace_invitations for delete
  using (public.is_workspace_member(workspace_id));

-- 4. SECURE RPC FUNCTIONS (COUPLE COLLABORATION & CONFLICT CONTROL)
-- ----------------------------------------------------------------------------

-- A. Create family workspace & register creator as husband or wife
create or replace function public.create_family_workspace(
  p_family_name text,
  p_role text,
  p_display_name text,
  p_initial_data jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_ws_id uuid;
  v_clean_name text := trim(coalesce(p_family_name, ''));
begin
  if v_uid is null or not public.is_current_user_authorized() then
    raise exception 'Akses ditolak: email belum diizinkan admin atau belum terverifikasi.';
  end if;

  if p_role not in ('husband', 'wife') then
    raise exception 'Role harus husband atau wife';
  end if;

  if length(v_clean_name) = 0 then
    raise exception 'Nama keluarga wajib diisi';
  end if;

  insert into public.workspaces (family_name, data, created_by, updated_by)
  values (v_clean_name, coalesce(p_initial_data, '{}'::jsonb), v_uid, v_uid)
  returning id into v_ws_id;

  insert into public.workspace_members (workspace_id, user_id, role, display_name)
  values (v_ws_id, v_uid, p_role, trim(coalesce(p_display_name, '')));

  return jsonb_build_object(
    'workspace_id', v_ws_id,
    'role', p_role,
    'revision', 1
  );
end;
$$;

-- B. Create secure single-use invitation code for spouse
create or replace function public.create_spouse_invitation(
  p_workspace_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_my_role text;
  v_target_role text;
  v_code text;
  v_expires timestamptz := now() + interval '7 days';
begin
  if v_uid is null or not public.is_current_user_authorized() then
    raise exception 'Akses ditolak: email belum diizinkan admin atau belum terverifikasi.';
  end if;

  select role into v_my_role
  from public.workspace_members
  where workspace_id = p_workspace_id and user_id = v_uid;

  if v_my_role is null then
    raise exception 'Anda bukan anggota workspace ini';
  end if;

  v_target_role := case when v_my_role = 'husband' then 'wife' else 'husband' end;

  if exists (
    select 1 from public.workspace_members
    where workspace_id = p_workspace_id and role = v_target_role
  ) then
    raise exception 'Pasangan untuk peran % sudah bergabung di workspace ini', v_target_role;
  end if;

  -- Invalidate previous unused invites for this workspace
  delete from public.workspace_invitations
  where workspace_id = p_workspace_id and used_at is null;

  v_code := 'FM-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 5, 4));

  insert into public.workspace_invitations (workspace_id, invite_code, invited_role, created_by, expires_at)
  values (p_workspace_id, v_code, v_target_role, v_uid, v_expires);

  return jsonb_build_object(
    'invite_code', v_code,
    'invited_role', v_target_role,
    'expires_at', v_expires
  );
end;
$$;

-- C. Join existing family workspace using valid invitation code
create or replace function public.join_workspace_by_code(
  p_invite_code text,
  p_display_name text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_inv record;
begin
  if v_uid is null or not public.is_current_user_authorized() then
    raise exception 'Akses ditolak: email belum diizinkan admin atau belum terverifikasi.';
  end if;

  select * into v_inv
  from public.workspace_invitations
  where invite_code = upper(trim(coalesce(p_invite_code, '')))
    and used_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Kode undangan tidak valid, sudah digunakan, atau kedaluwarsa';
  end if;

  if exists (
    select 1 from public.workspace_members
    where workspace_id = v_inv.workspace_id and user_id = v_uid
  ) then
    raise exception 'Anda sudah terdaftar di workspace keluarga ini';
  end if;

  if exists (
    select 1 from public.workspace_members
    where workspace_id = v_inv.workspace_id and role = v_inv.invited_role
  ) then
    raise exception 'Slot peran pasangan sudah terisi';
  end if;

  insert into public.workspace_members (workspace_id, user_id, role, display_name)
  values (v_inv.workspace_id, v_uid, v_inv.invited_role, trim(coalesce(p_display_name, '')));

  update public.workspace_invitations
  set used_by = v_uid, used_at = now()
  where id = v_inv.id;

  return jsonb_build_object(
    'workspace_id', v_inv.workspace_id,
    'role', v_inv.invited_role
  );
end;
$$;

-- D. Optimistic-concurrency save (prevents silent overwrite on couple conflict)
create or replace function public.save_workspace_with_revision(
  p_workspace_id uuid,
  p_expected_revision bigint,
  p_data jsonb,
  p_family_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_current record;
  v_next_rev bigint;
begin
  if v_uid is null or not public.is_workspace_member(p_workspace_id) then
    raise exception 'Unauthorized';
  end if;

  select revision, data, family_name, updated_at into v_current
  from public.workspaces
  where id = p_workspace_id
  for update;

  if not found then
    raise exception 'Workspace tidak ditemukan';
  end if;

  if p_expected_revision is not null and v_current.revision <> p_expected_revision then
    return jsonb_build_object(
      'status', 'conflict',
      'server_revision', v_current.revision,
      'server_data', v_current.data,
      'updated_at', v_current.updated_at
    );
  end if;

  v_next_rev := v_current.revision + 1;

  update public.workspaces
  set
    data = p_data,
    family_name = coalesce(nullif(trim(p_family_name), ''), family_name),
    revision = v_next_rev,
    updated_by = v_uid,
    updated_at = now()
  where id = p_workspace_id;

  return jsonb_build_object(
    'status', 'ok',
    'revision', v_next_rev
  );
end;
$$;

-- 5. ENABLE REALTIME FOR COUPLE SYNCHRONIZATION
-- ----------------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.workspaces;
exception
  when duplicate_object then null;
end $$;
