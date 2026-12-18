-- MySigns MVP schema (Supabase / PostgreSQL)

-- A. Connect public.users to Supabase Auth
create table users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  role text not null check (role in ('parent', 'teacher')),
  created_at timestamptz not null default now()
);

create table children (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references users(id),
  display_name text not null,
  avatar text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- B. Use generated ID + partial unique index so revoked teachers can be re-invited while preserving grant history
create table child_access (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id),
  user_id uuid not null references users(id),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create unique index child_access_active_unique
  on child_access (child_id, user_id)
  where revoked_at is null;

-- E. Add soft deletion (deleted_at) to signs
create table signs (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id),
  meaning text not null,
  category text not null,
  context text not null default '',
  status text not null default 'active' check (status in ('active', 'retired')),
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table sign_media (
  sign_id uuid primary key references signs(id) on delete cascade,
  storage_key text not null,
  mime text not null,
  size int not null,
  duration real not null,
  created_at timestamptz not null default now()
);

create table sign_features (
  sign_id uuid not null references signs(id) on delete cascade,
  grp text not null,
  value text not null,
  created_at timestamptz not null default now(),
  primary key (sign_id, grp, value)
);

create table sign_aliases (
  sign_id uuid not null references signs(id) on delete cascade,
  alias text not null,
  created_at timestamptz not null default now(),
  primary key (sign_id, alias)
);

create table invitations (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id),
  token_hash text not null unique,
  email text,
  permission text not null default 'view_suggest',
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- C. Restrict suggestion statuses
create table sign_suggestions (
  id uuid primary key default gen_random_uuid(),
  sign_id uuid not null references signs(id) on delete cascade,
  teacher_id uuid not null references users(id),
  meaning text,
  context text,
  note text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- D. Prevent duplicate version numbers for the same sign
create table sign_versions (
  id uuid primary key default gen_random_uuid(),
  sign_id uuid not null references signs(id) on delete cascade,
  version int not null,
  meaning text not null,
  context text not null,
  created_at timestamptz not null default now(),
  unique (sign_id, version)
);

-- F. Automatically update signs.updated_at on row updates
create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger signs_set_updated_at
  before update on signs
  for each row
  execute function set_updated_at();

-- RLS with no policies: the browser's anon key cannot touch tables; only the backend (service role) can.
do $$
declare
  t text;
begin
  foreach t in array array[
    'users',
    'children',
    'child_access',
    'signs',
    'sign_media',
    'sign_features',
    'sign_aliases',
    'invitations',
    'sign_suggestions',
    'sign_versions'
  ] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;