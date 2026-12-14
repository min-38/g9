-- g9 Supabase schema (MVP 2). See erd.md for meaning.
-- Writes that need game context (friend requests, reports, focus sessions) go through the server (service_role).

-- ---------- enums ----------
create type friend_request_status as enum ('pending', 'accepted', 'declined', 'canceled');
create type report_reason as enum ('abuse', 'spam', 'sexual', 'privacy', 'other');
create type report_status as enum ('open', 'resolved', 'dismissed');
create type sanction_type as enum ('chat_mute', 'suspend', 'ban');
create type activity_type as enum ('study', 'coding', 'reading', 'work', 'writing', 'drawing', 'music', 'rest');

-- ---------- tables ----------
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 2 and 16),
  tag text not null check (tag ~ '^[0-9]{4}$'),
  suit_color smallint not null default 0 check (suit_color between 0 and 11),
  birth_year smallint not null,
  country char(2) not null,
  onboarded boolean not null default false,
  friend_requests_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  unique (nickname, tag)
);

create view public_profiles as
  select id, nickname, tag, suit_color from profiles;

create table friend_requests (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references profiles (id) on delete cascade,
  to_id uuid not null references profiles (id) on delete cascade,
  status friend_request_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (from_id <> to_id)
);
create unique index friend_requests_one_pending
  on friend_requests (from_id, to_id) where status = 'pending';

create table friendships (
  user_a uuid not null references profiles (id) on delete cascade,
  user_b uuid not null references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);

create table blocks (
  blocker_id uuid not null references profiles (id) on delete cascade,
  blocked_id uuid not null references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references profiles (id) on delete set null,
  target_id uuid references profiles (id) on delete set null,
  reason report_reason not null,
  detail text check (char_length(detail) <= 300),
  chat_snapshot jsonb not null default '[]',
  channel text not null,
  status report_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index reports_open on reports (status, created_at);

create table sanctions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles (id) on delete set null,
  identity_hash text not null,
  type sanction_type not null,
  until timestamptz,               -- null = permanent
  reason text not null,
  created_by uuid,                 -- null = automatic
  created_at timestamptz not null default now()
);
create index sanctions_user on sanctions (user_id);
create index sanctions_identity on sanctions (identity_hash);

create table focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  activity activity_type not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  check (ended_at is null or ended_at >= started_at)
);
create index focus_sessions_user_day on focus_sessions (user_id, started_at);

create table admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table admin_actions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references admins (user_id),
  target_id uuid,
  report_id uuid references reports (id) on delete set null,
  action text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- ---------- helper ----------
create function is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

-- ---------- RLS ----------
alter table profiles enable row level security;
create policy "own profile read" on profiles for select using (id = auth.uid() or is_admin());
create policy "own profile update" on profiles for update using (id = auth.uid());
revoke update on profiles from authenticated;
grant update (nickname, suit_color, onboarded, friend_requests_enabled) on profiles to authenticated;
grant select on public_profiles to authenticated, anon;

alter table friend_requests enable row level security;
create policy "own requests read" on friend_requests for select
  using (from_id = auth.uid() or to_id = auth.uid());

alter table friendships enable row level security;
create policy "own friendships read" on friendships for select
  using (user_a = auth.uid() or user_b = auth.uid());
create policy "own friendships delete" on friendships for delete
  using (user_a = auth.uid() or user_b = auth.uid());

alter table blocks enable row level security;
create policy "own blocks" on blocks for all
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

alter table reports enable row level security;
create policy "admin reports" on reports for all using (is_admin()) with check (is_admin());

alter table sanctions enable row level security;
create policy "own sanctions read" on sanctions for select using (user_id = auth.uid() or is_admin());
create policy "admin sanctions write" on sanctions for all using (is_admin()) with check (is_admin());

alter table focus_sessions enable row level security;
create policy "own focus read" on focus_sessions for select using (user_id = auth.uid());

alter table admins enable row level security;          -- no policies: SQL / service_role only

alter table admin_actions enable row level security;
create policy "admin actions read" on admin_actions for select using (is_admin());

-- ---------- retention (pg_cron, daily) ----------
-- select cron.schedule('g9-retention', '0 4 * * *', $$
--   delete from reports where resolved_at < now() - interval '1 year';
--   delete from sanctions where until is not null and until < now() - interval '1 year';
-- $$);
