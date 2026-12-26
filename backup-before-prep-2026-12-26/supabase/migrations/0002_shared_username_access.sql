-- Add non-email couple access for anonymous browser sessions.
create table if not exists public.couple_access (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  member_slot smallint not null check (member_slot in (1, 2)),
  display_name text not null check (char_length(display_name) between 1 and 60),
  authorized_at timestamptz not null default now()
);
create index if not exists couple_access_couple_slot_idx on public.couple_access (couple_id, member_slot);
alter table public.couple_access enable row level security;
grant select on public.couple_access to authenticated;
drop policy if exists "members read their own shared access" on public.couple_access;
create policy "members read their own shared access" on public.couple_access
  for select to authenticated using (auth_user_id = (select auth.uid()));

create or replace function public.is_couple_member(target_couple_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.couple_members as membership
    where membership.couple_id = target_couple_id
      and membership.user_id = (select auth.uid())
  ) or exists (
    select 1 from public.couple_access as access_session
    where access_session.couple_id = target_couple_id
      and access_session.auth_user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_couple_member(uuid) from public, anon;
grant execute on function public.is_couple_member(uuid) to authenticated;

create table if not exists public.couple_login_limits (
  key_hash text primary key check (key_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null default now(),
  attempt_count integer not null default 0
);
alter table public.couple_login_limits enable row level security;

create or replace function public.consume_couple_login_attempt(target_key_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  attempts integer;
begin
  if target_key_hash is null or target_key_hash !~ '^[a-f0-9]{64}$' then return false; end if;
  insert into public.couple_login_limits (key_hash, window_started_at, attempt_count)
  values (target_key_hash, now(), 1)
  on conflict (key_hash) do update set
    window_started_at = case
      when public.couple_login_limits.window_started_at < now() - interval '15 minutes' then now()
      else public.couple_login_limits.window_started_at
    end,
    attempt_count = case
      when public.couple_login_limits.window_started_at < now() - interval '15 minutes' then 1
      else public.couple_login_limits.attempt_count + 1
    end
  returning attempt_count into attempts;
  return attempts <= 8;
end;
$$;
revoke all on function public.consume_couple_login_attempt(text) from public, anon, authenticated;
grant execute on function public.consume_couple_login_attempt(text) to service_role;
