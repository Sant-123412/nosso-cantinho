-- Nosso Cantinho: esquema inicial com acesso restrito a membros do mesmo casal.
-- Rode no SQL Editor do projeto Supabase após criá-lo.
create extension if not exists pgcrypto;

create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Nosso Cantinho',
  cover_path text,
  created_at timestamptz not null default now()
);
alter table public.couples add column if not exists cover_path text;
create table if not exists public.couple_members (
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_slot smallint not null check (member_slot in (1, 2)),
  joined_at timestamptz not null default now(),
  primary key (couple_id, user_id),
  unique (couple_id, member_slot),
  unique (user_id)
);
create table if not exists public.couple_access (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  member_slot smallint not null check (member_slot in (1, 2)),
  display_name text not null check (char_length(display_name) between 1 and 60),
  authorized_at timestamptz not null default now()
);
create index if not exists couple_access_couple_slot_idx on public.couple_access (couple_id, member_slot);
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

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  avatar_path text,
  updated_at timestamptz not null default now()
);
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id),
  title text not null check (char_length(title) between 1 and 120),
  happened_at date not null,
  description text not null default '',
  category text not null default 'momento' check (char_length(category) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id),
  title text not null check (char_length(title) between 1 and 160),
  body text not null default '',
  is_favorite boolean not null default false,
  open_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.letter_versions (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.letters(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  edited_by uuid not null default auth.uid() references auth.users(id),
  title text not null,
  body text not null,
  saved_at timestamptz not null default now()
);

create or replace function public.save_letter_version()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.title is distinct from new.title or old.body is distinct from new.body then
    insert into public.letter_versions (letter_id, couple_id, edited_by, title, body)
    values (old.id, old.couple_id, (select auth.uid()), old.title, old.body);
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists save_letter_version_before_update on public.letters;
create trigger save_letter_version_before_update before update on public.letters
for each row execute function public.save_letter_version();

create table if not exists public.albums (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id),
  title text not null check (char_length(title) between 1 and 100),
  created_at timestamptz not null default now()
);
create table if not exists public.gallery_assets (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  album_id uuid references public.albums(id) on delete set null,
  memory_id uuid references public.memories(id) on delete set null,
  created_by uuid not null default auth.uid() references auth.users(id),
  storage_path text not null unique,
  media_type text not null check (media_type in ('image', 'video')),
  caption text not null default '',
  happened_at date,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id),
  title text not null check (char_length(title) between 1 and 160),
  category text not null default 'Sonho',
  details text not null default '',
  is_done boolean not null default false,
  done_at timestamptz,
  done_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.plan_votes (
  plan_id uuid not null references public.plans(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  vote smallint not null check (vote in (-1, 1)),
  updated_at timestamptz not null default now(),
  primary key (plan_id, user_id)
);
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id),
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '',
  event_type text not null default 'encontro',
  starts_at timestamptz not null,
  ends_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled', 'unavailable')),
  unavailable_reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create table if not exists public.couple_messages (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id),
  body text not null check (char_length(body) between 1 and 1000),
  show_on date,
  created_at timestamptz not null default now()
);

create index if not exists memories_couple_date_idx on public.memories (couple_id, happened_at desc);
create index if not exists letters_couple_updated_idx on public.letters (couple_id, updated_at desc);
create index if not exists albums_couple_created_idx on public.albums (couple_id, created_at desc);
create index if not exists gallery_couple_created_idx on public.gallery_assets (couple_id, created_at desc);
create index if not exists plans_couple_created_idx on public.plans (couple_id, created_at desc);
create index if not exists events_couple_start_idx on public.calendar_events (couple_id, starts_at);
create index if not exists messages_couple_date_idx on public.couple_messages (couple_id, show_on desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists memories_touch_updated_at on public.memories;
create trigger memories_touch_updated_at before update on public.memories
for each row execute function public.touch_updated_at();
drop trigger if exists plans_touch_updated_at on public.plans;
create trigger plans_touch_updated_at before update on public.plans
for each row execute function public.touch_updated_at();
drop trigger if exists events_touch_updated_at on public.calendar_events;
create trigger events_touch_updated_at before update on public.calendar_events
for each row execute function public.touch_updated_at();

alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.couple_access enable row level security;
alter table public.profiles enable row level security;
alter table public.memories enable row level security;
alter table public.letters enable row level security;
alter table public.letter_versions enable row level security;
alter table public.albums enable row level security;
alter table public.gallery_assets enable row level security;
alter table public.plans enable row level security;
alter table public.plan_votes enable row level security;
alter table public.calendar_events enable row level security;
alter table public.couple_messages enable row level security;

create policy "members read their own membership" on public.couple_members
  for select to authenticated using (user_id = (select auth.uid()));
create policy "members read their own shared access" on public.couple_access
  for select to authenticated using (auth_user_id = (select auth.uid()));
create policy "members read their couple" on public.couples
  for select to authenticated using (public.is_couple_member(id));
create policy "members update their couple cover" on public.couples
  for update to authenticated using (public.is_couple_member(id)) with check (public.is_couple_member(id));
create policy "couple members manage profiles" on public.profiles
  for all to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy "couple members manage memories" on public.memories
  for all to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy "couple members read available letters" on public.letters
  for select to authenticated using (public.is_couple_member(couple_id) and (open_at is null or open_at <= now() or created_by = (select auth.uid())));
create policy "couple members create letters" on public.letters
  for insert to authenticated with check (public.is_couple_member(couple_id) and created_by = (select auth.uid()));
create policy "couple members update available letters" on public.letters
  for update to authenticated
  using (public.is_couple_member(couple_id) and (open_at is null or open_at <= now() or created_by = (select auth.uid())))
  with check (public.is_couple_member(couple_id));
create policy "couple members delete letters" on public.letters
  for delete to authenticated using (public.is_couple_member(couple_id) and (open_at is null or open_at <= now() or created_by = (select auth.uid())));
create policy "couple members read letter versions" on public.letter_versions
  for select to authenticated using (public.is_couple_member(couple_id) and exists (
    select 1 from public.letters as letter
    where letter.id = letter_id and (letter.open_at is null or letter.open_at <= now() or letter.created_by = (select auth.uid()))
  ));
create policy "couple members manage albums" on public.albums
  for all to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy "couple members manage gallery assets" on public.gallery_assets
  for all to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy "couple members manage plans" on public.plans
  for all to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy "couple members read votes" on public.plan_votes
  for select to authenticated using (public.is_couple_member(couple_id));
create policy "members cast own votes" on public.plan_votes
  for insert to authenticated with check (
    public.is_couple_member(couple_id) and user_id = (select auth.uid())
    and exists (select 1 from public.plans as plan where plan.id = plan_votes.plan_id and plan.couple_id = plan_votes.couple_id)
  );
create policy "members change own votes" on public.plan_votes
  for update to authenticated using (public.is_couple_member(couple_id) and user_id = (select auth.uid()))
  with check (
    public.is_couple_member(couple_id) and user_id = (select auth.uid())
    and exists (select 1 from public.plans as plan where plan.id = plan_votes.plan_id and plan.couple_id = plan_votes.couple_id)
  );
create policy "members remove own votes" on public.plan_votes
  for delete to authenticated using (public.is_couple_member(couple_id) and user_id = (select auth.uid()));
create policy "couple members manage calendar" on public.calendar_events
  for all to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy "couple members manage messages" on public.couple_messages
  for all to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));

grant select on public.couples, public.couple_members, public.couple_access to authenticated;
grant update (cover_path) on public.couples to authenticated;
grant select, insert, update, delete on public.profiles, public.memories, public.letters,
  public.albums, public.gallery_assets, public.plans, public.plan_votes,
  public.calendar_events, public.couple_messages to authenticated;
grant select on public.letter_versions to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('couple-private', 'couple-private', false, 104857600,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm'])
on conflict (id) do update set public = false;
create policy "couple members read private media" on storage.objects
  for select to authenticated using (
    bucket_id = 'couple-private'
    and public.is_couple_member(((storage.foldername(name))[1])::uuid)
  );
create policy "couple members upload private media" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'couple-private'
    and public.is_couple_member(((storage.foldername(name))[1])::uuid)
  );
create policy "couple members update private media" on storage.objects
  for update to authenticated using (
    bucket_id = 'couple-private'
    and public.is_couple_member(((storage.foldername(name))[1])::uuid)
  ) with check (
    bucket_id = 'couple-private'
    and public.is_couple_member(((storage.foldername(name))[1])::uuid)
  );
create policy "couple members delete private media" on storage.objects
  for delete to authenticated using (
    bucket_id = 'couple-private'
    and public.is_couple_member(((storage.foldername(name))[1])::uuid)
  );

do $$
begin
  begin alter publication supabase_realtime add table public.memories; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.couples; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.letters; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.albums; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.gallery_assets; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.plans; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.plan_votes; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.calendar_events; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.couple_messages; exception when duplicate_object then null; end;
end;
$$;
