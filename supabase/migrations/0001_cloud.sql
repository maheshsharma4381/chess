-- Login, online save and the coach's class (spec docs/superpowers/specs/2026-12-27-login-coach-design.md, section 8).
-- Every table has row-level security; the helper functions below are SECURITY DEFINER so policies can ask
-- "who owns this profile / class" without reading through each other's policies (no recursion).
-- Plain CREATE TABLE on purpose: if a table of this name already exists in the project, this fails instead of mixing in.

-- ── Tables ────────────────────────────────────────────────────────────────────────────────────────────────────────

create table public.consents (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('adult_terms')),
  version int not null check (version > 0),
  accepted_at timestamptz not null default now()
);
create index consents_user on public.consents (user_id);

-- id is the phone's profile id (a random UUID, or a random string where randomUUID is missing).
create table public.profiles (
  id text primary key check (char_length(id) between 8 and 64),
  owner uuid not null references auth.users (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 40),
  avatar jsonb not null,
  state jsonb not null,
  updated_at timestamptz not null
);
create index profiles_owner on public.profiles (owner);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  coach_name text not null check (char_length(coach_name) between 1 and 40),
  code text not null,
  created_at timestamptz not null default now(),
  archived boolean not null default false
);
create index classes_owner on public.classes (owner);
-- Unique among live classes, so an archived class's code can come back.
create unique index classes_live_code on public.classes (code) where not archived;

-- A profile is in at most one class: profile_id is the key.
create table public.members (
  profile_id text primary key references public.profiles (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  joined_at timestamptz not null default now()
);
create index members_class on public.members (class_id);

create table public.student_stats (
  profile_id text primary key references public.profiles (id) on delete cascade,
  summary jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.homework (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  profile_id text references public.profiles (id) on delete cascade, -- null: the whole class
  kind text not null check (kind in ('lesson', 'puzzles', 'game')),
  target text not null check (char_length(target) between 1 and 64),
  count int not null check (count between 1 and 50),
  due_day int not null,
  created_at timestamptz not null default now()
);
create index homework_class on public.homework (class_id);

create table public.homework_progress (
  homework_id uuid not null references public.homework (id) on delete cascade,
  profile_id text not null references public.profiles (id) on delete cascade,
  done int not null check (done >= 0),
  total int not null check (total >= 0),
  updated_at timestamptz not null default now(),
  primary key (homework_id, profile_id)
);

create table public.nudges (
  id uuid primary key default gen_random_uuid(),
  homework_id uuid not null references public.homework (id) on delete cascade,
  profile_id text not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  seen boolean not null default false
);
create index nudges_profile on public.nudges (profile_id);

-- ── Helpers for the policies ─────────────────────────────────────────────────────────────────────────────────────

create function public.owns_profile(p_profile text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = p_profile and owner = (select auth.uid()));
$$;

create function public.owns_class(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.classes where id = p_class and owner = (select auth.uid()));
$$;

-- The owner of the live class this profile is in (null when it is in none).
create function public.coach_of(p_profile text) returns uuid
language sql stable security definer set search_path = '' as $$
  select c.owner from public.members m join public.classes c on c.id = m.class_id
  where m.profile_id = p_profile and not c.archived;
$$;

create function public.in_class(p_profile text, p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where profile_id = p_profile and class_id = p_class);
$$;

-- One of my profiles is in this class.
create function public.my_profile_in(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m join public.profiles p on p.id = m.profile_id
                 where m.class_id = p_class and p.owner = (select auth.uid()));
$$;

create function public.owns_homework(p_homework uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.homework h join public.classes c on c.id = h.class_id
                 where h.id = p_homework and c.owner = (select auth.uid()));
$$;

create function public.homework_class(p_homework uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select class_id from public.homework where id = p_homework;
$$;

revoke all on function public.owns_profile(text), public.owns_class(uuid), public.coach_of(text), public.in_class(text, uuid),
  public.my_profile_in(uuid), public.owns_homework(uuid), public.homework_class(uuid) from public, anon;
grant execute on function public.owns_profile(text), public.owns_class(uuid), public.coach_of(text), public.in_class(text, uuid),
  public.my_profile_in(uuid), public.owns_homework(uuid), public.homework_class(uuid) to authenticated;

-- ── Class codes and the limit of 3 live classes per account ───────────────────────────────────────────────────────

-- 5 characters from ABCDEFGHJKLMNPQRSTUVWXYZ23456789 (no I, O, 0, 1), unique among live classes.
create function public.new_class_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    select string_agg(substr(alphabet, 1 + floor(random() * 32)::int, 1), '') into c from generate_series(1, 5);
    exit when not exists (select 1 from public.classes where code = c and not archived);
  end loop;
  return c;
end $$;

create function public.classes_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.owner := auth.uid();
  new.code := public.new_class_code();
  new.archived := false;
  if (select count(*) from public.classes where owner = new.owner and not archived) >= 3 then
    raise exception 'limit';
  end if;
  return new;
end $$;
create trigger classes_before_insert before insert on public.classes
  for each row execute function public.classes_before_insert();
revoke all on function public.new_class_code(), public.classes_before_insert() from public, anon, authenticated;

-- ── Row-level security ───────────────────────────────────────────────────────────────────────────────────────────

alter table public.consents enable row level security;
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.members enable row level security;
alter table public.student_stats enable row level security;
alter table public.homework enable row level security;
alter table public.homework_progress enable row level security;
alter table public.nudges enable row level security;

-- Logged-out visitors read nothing directly; class_by_code below is their only door.
revoke all on public.consents, public.profiles, public.classes, public.members, public.student_stats,
  public.homework, public.homework_progress, public.nudges from anon;

create policy "own consents" on public.consents for select to authenticated using (user_id = (select auth.uid()));
create policy "add own consent" on public.consents for insert to authenticated with check (user_id = (select auth.uid()));

create policy "owner reads profiles" on public.profiles for select to authenticated using (owner = (select auth.uid()));
create policy "owner adds profiles" on public.profiles for insert to authenticated with check (owner = (select auth.uid()));
create policy "owner changes profiles" on public.profiles for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "owner deletes profiles" on public.profiles for delete to authenticated using (owner = (select auth.uid()));

-- Classes: the owner only. Students see their class through class_of_profile, which leaves out the owner's id.
create policy "owner reads classes" on public.classes for select to authenticated using (owner = (select auth.uid()));
create policy "owner adds classes" on public.classes for insert to authenticated with check (owner = (select auth.uid()));
create policy "owner changes classes" on public.classes for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "owner deletes classes" on public.classes for delete to authenticated using (owner = (select auth.uid()));
revoke update on public.classes from authenticated;
grant update (name, coach_name, archived) on public.classes to authenticated;

-- Members: joining goes through join_class; the profile's owner may leave, the class owner may read and remove.
create policy "profile owner or coach reads members" on public.members for select to authenticated
  using (public.owns_profile(profile_id) or public.owns_class(class_id));
create policy "profile owner leaves, coach removes" on public.members for delete to authenticated
  using (public.owns_profile(profile_id) or public.owns_class(class_id));

create policy "profile owner reads stats" on public.student_stats for select to authenticated
  using (public.owns_profile(profile_id) or public.coach_of(profile_id) = (select auth.uid()));
create policy "profile owner adds stats" on public.student_stats for insert to authenticated with check (public.owns_profile(profile_id));
create policy "profile owner changes stats" on public.student_stats for update to authenticated
  using (public.owns_profile(profile_id)) with check (public.owns_profile(profile_id));
create policy "profile owner deletes stats" on public.student_stats for delete to authenticated using (public.owns_profile(profile_id));

-- Homework: the class owner gives it (to the whole class or to one member); members read what is theirs.
create policy "coach or student reads homework" on public.homework for select to authenticated using (
  public.owns_class(class_id)
  or (profile_id is null and public.my_profile_in(class_id))
  or (public.owns_profile(profile_id) and public.in_class(profile_id, class_id)));
create policy "coach gives homework" on public.homework for insert to authenticated with check (
  public.owns_class(class_id) and (profile_id is null or public.in_class(profile_id, class_id)));
create policy "coach deletes homework" on public.homework for delete to authenticated using (public.owns_class(class_id));

create policy "student or coach reads progress" on public.homework_progress for select to authenticated
  using (public.owns_profile(profile_id) or public.owns_homework(homework_id));
create policy "student adds progress" on public.homework_progress for insert to authenticated
  with check (public.owns_profile(profile_id) and public.in_class(profile_id, public.homework_class(homework_id)));
create policy "student changes progress" on public.homework_progress for update to authenticated
  using (public.owns_profile(profile_id))
  with check (public.owns_profile(profile_id) and public.in_class(profile_id, public.homework_class(homework_id)));

create policy "student or coach reads nudges" on public.nudges for select to authenticated
  using (public.owns_profile(profile_id) or public.owns_homework(homework_id));
create policy "coach nudges" on public.nudges for insert to authenticated
  with check (public.owns_homework(homework_id) and public.in_class(profile_id, public.homework_class(homework_id)));
create policy "student marks seen" on public.nudges for update to authenticated
  using (public.owns_profile(profile_id)) with check (public.owns_profile(profile_id));
revoke update on public.nudges from authenticated;
grant update (seen) on public.nudges to authenticated;

-- ── RPCs ─────────────────────────────────────────────────────────────────────────────────────────────────────────

-- For the invite card, logged in or not: only the class name and the coach's name.
create function public.class_by_code(p_code text) returns table (name text, coach_name text)
language sql stable security definer set search_path = '' as $$
  select c.name, c.coach_name from public.classes c where c.code = upper(trim(p_code)) and not c.archived;
$$;
revoke all on function public.class_by_code(text) from public;
grant execute on function public.class_by_code(text) to anon, authenticated;

-- Joins (or moves) one of my profiles to the class with this code.
create function public.join_class(p_code text, p_profile text) returns table (id uuid, name text, coach_name text, code text)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare k public.classes;
begin
  if not public.owns_profile(p_profile) then raise exception 'denied'; end if;
  select * into k from public.classes c where c.code = upper(trim(p_code)) and not c.archived;
  if k.id is null then raise exception 'no class'; end if;
  insert into public.members (profile_id, class_id) values (p_profile, k.id)
    on conflict (profile_id) do update set class_id = excluded.class_id, joined_at = now()
    where public.members.class_id <> excluded.class_id;
  return query select k.id, k.name, k.coach_name, k.code;
end $$;
revoke all on function public.join_class(text, text) from public, anon;
grant execute on function public.join_class(text, text) to authenticated;

-- The class one of my profiles is in, without the coach's account id.
create function public.class_of_profile(p_profile text) returns table (id uuid, name text, coach_name text, code text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name, c.coach_name, c.code from public.members m join public.classes c on c.id = m.class_id
  where m.profile_id = p_profile and not c.archived and public.owns_profile(p_profile);
$$;
revoke all on function public.class_of_profile(text) from public, anon;
grant execute on function public.class_of_profile(text) to authenticated;

-- What the coach sees of each member: nickname, avatar and the summary row. Never the saved state.
create function public.class_members(p_class uuid) returns table (profile_id text, nickname text, avatar jsonb, summary jsonb)
language sql stable security definer set search_path = '' as $$
  select m.profile_id, p.nickname, p.avatar, s.summary
  from public.members m join public.profiles p on p.id = m.profile_id
  left join public.student_stats s on s.profile_id = m.profile_id
  where m.class_id = p_class and public.owns_class(p_class)
  order by m.joined_at;
$$;
revoke all on function public.class_members(uuid) from public, anon;
grant execute on function public.class_members(uuid) to authenticated;

-- ── Realtime: private channels live:{profile_id} ─────────────────────────────────────────────────────────────────
-- The profile's owner may send (presence and broadcast) and receive; the owner of the profile's class may receive.
-- Classmates get nothing.

create policy "live: owner sends" on realtime.messages for insert to authenticated with check (
  realtime.messages.extension in ('presence', 'broadcast')
  and split_part((select realtime.topic()), ':', 1) = 'live'
  and public.owns_profile(split_part((select realtime.topic()), ':', 2)));

create policy "live: owner and coach receive" on realtime.messages for select to authenticated using (
  realtime.messages.extension in ('presence', 'broadcast')
  and split_part((select realtime.topic()), ':', 1) = 'live'
  and (public.owns_profile(split_part((select realtime.topic()), ':', 2))
       or public.coach_of(split_part((select realtime.topic()), ':', 2)) = (select auth.uid())));
