-- The deferred minors of the login-coach final review (plan docs/superpowers/plans/2026-12-27-login-minors.md, Task 1).

-- ── 1. The policy helpers leave the API's schema ──────────────────────────────────────────────────────────────────
-- In public they were callable as RPCs (coach_of told any logged-in user a coach's account id). The API serves only
-- public, so in `private` nobody can call them, while the policies keep using the same functions (they point at the
-- function, not its name). Their grants move with them. The RPCs that call them by name are made again below.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
alter function public.owns_profile(text) set schema private;
alter function public.owns_class(uuid) set schema private;
alter function public.coach_of(text) set schema private;
alter function public.in_class(text, uuid) set schema private;
alter function public.my_profile_in(uuid) set schema private;
alter function public.owns_homework(uuid) set schema private;
alter function public.homework_class(uuid) set schema private;

create or replace function public.join_class(p_code text, p_profile text) returns table (id uuid, name text, coach_name text, code text)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare k public.classes;
begin
  if not private.owns_profile(p_profile) then raise exception 'denied'; end if;
  select * into k from public.classes c where c.code = upper(trim(p_code)) and not c.archived;
  if k.id is null then raise exception 'no class'; end if;
  insert into public.members (profile_id, class_id) values (p_profile, k.id)
    on conflict (profile_id) do update set class_id = excluded.class_id, joined_at = now()
    where public.members.class_id <> excluded.class_id;
  return query select k.id, k.name, k.coach_name, k.code;
end $$;

create or replace function public.class_of_profile(p_profile text) returns table (id uuid, name text, coach_name text, code text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name, c.coach_name, c.code from public.members m join public.classes c on c.id = m.class_id
  where m.profile_id = p_profile and not c.archived and private.owns_profile(p_profile);
$$;

create or replace function public.class_members(p_class uuid) returns table (profile_id text, nickname text, avatar jsonb, summary jsonb)
language sql stable security definer set search_path = '' as $$
  select m.profile_id, p.nickname, p.avatar, s.summary
  from public.members m join public.profiles p on p.id = m.profile_id
  left join public.student_stats s on s.profile_id = m.profile_id
  where m.class_id = p_class and private.owns_class(p_class)
  order by m.joined_at;
$$;

-- ── 2. The limit of 3 live classes has no gaps ────────────────────────────────────────────────────────────────────
-- One account's class changes wait for each other, so two inserts at once cannot both see room for a third; an
-- archived class coming back counts too. Owner and code never change after the insert.
create or replace function public.classes_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.owner := auth.uid();
  perform pg_advisory_xact_lock(hashtextextended('classes:' || new.owner::text, 0));
  new.code := public.new_class_code();
  new.archived := false;
  if (select count(*) from public.classes where owner = new.owner and not archived) >= 3 then
    raise exception 'limit';
  end if;
  return new;
end $$;

create function public.classes_before_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.owner is distinct from old.owner or new.code is distinct from old.code then raise exception 'denied'; end if;
  if old.archived and not new.archived then
    perform pg_advisory_xact_lock(hashtextextended('classes:' || old.owner::text, 0));
    if (select count(*) from public.classes where owner = old.owner and not archived) >= 3 then
      raise exception 'limit';
    end if;
    -- Its old code may belong to a live class by now: it comes back with a new one.
    if exists (select 1 from public.classes where code = old.code and not archived) then new.code := public.new_class_code(); end if;
  end if;
  return new;
end $$;
create trigger classes_before_update before update on public.classes
  for each row execute function public.classes_before_update();
revoke all on function public.classes_before_insert(), public.classes_before_update() from public, anon, authenticated;

-- ── 3. Homework names something the app has ───────────────────────────────────────────────────────────────────────
-- The target is an id (a lesson, a puzzle theme), never free text for the child to read; a game with the coach is 'coach'.
-- The app also shows only targets it knows (core/homework.ts knownTarget).
alter table public.homework add constraint homework_target_id
  check (target ~ '^[A-Za-z0-9_-]{1,64}$' and (kind <> 'game' or target = 'coach'));
