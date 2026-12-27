-- Row-level security checks for supabase/migrations/0001_cloud.sql, 0002_save_profile.sql, 0003_minors.sql and 0004_live_in_class.sql (spec 2026-12-27 login and coach, section 8).
-- Run the whole file as one statement (Supabase MCP execute_sql, the SQL editor, or psql) after the migration.
-- It makes throwaway users and rows, acts as each user, and always ends by raising an exception, so every row it
-- made is rolled back. PASS is the error "RLS OK"; any other error names the rule that failed.
do $rls$
declare
  a uuid := gen_random_uuid();   -- a parent with profile pa
  b uuid := gen_random_uuid();   -- another parent with profile pb, in the same class: a classmate
  c uuid := gen_random_uuid();   -- the coach
  pa text := 'rls-a-' || replace(gen_random_uuid()::text, '-', '');
  pb text := 'rls-b-' || replace(gen_random_uuid()::text, '-', '');
  k uuid; k2 uuid; kcode text; hw_a uuid; nudge_a uuid; n int; j jsonb; ok_limit boolean := false;
  admin text := current_user;   -- the role this file runs as, to come back to
begin
  -- The policy helpers are not RPCs: they live outside the API's schema.
  if to_regprocedure('public.coach_of(text)') is not null or to_regprocedure('public.owns_profile(text)') is not null then
    raise exception 'FAIL: the policy helpers are still callable through the API';
  end if;

  insert into auth.users (id, aud, role, email) values
    (a, 'authenticated', 'authenticated', a || '@rls.test'),
    (b, 'authenticated', 'authenticated', b || '@rls.test'),
    (c, 'authenticated', 'authenticated', c || '@rls.test');

  -- As A: a profile and its summary.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  perform set_config('role', 'authenticated', true);
  insert into public.profiles (id, owner, nickname, avatar, state, updated_at) values (pa, a, 'Asha', '{}', '{"secret":1}', now());
  insert into public.student_stats (profile_id, summary) values (pa, '{"v":1}');
  insert into public.consents (kind, version) values ('adult_terms', 1);

  -- As B: a profile; B cannot read, change or take A's.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', b::text, true);
  insert into public.profiles (id, owner, nickname, avatar, state, updated_at) values (pb, b, 'Bina', '{}', '{}', now());
  select count(*) into n from public.profiles where id = pa;
  if n <> 0 then raise exception 'FAIL: B reads A''s profile'; end if;
  select count(*) into n from public.student_stats where profile_id = pa;
  if n <> 0 then raise exception 'FAIL: B reads A''s student_stats'; end if;
  select count(*) into n from public.consents;
  if n <> 0 then raise exception 'FAIL: B reads A''s consent'; end if;
  update public.profiles set nickname = 'x' where id = pa;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: B changes A''s profile'; end if;
  begin
    insert into public.profiles (id, owner, nickname, avatar, state, updated_at) values ('rls-x-' || a, a, 'x', '{}', '{}', now());
    raise exception 'FAIL: B makes a profile owned by A';
  exception when insufficient_privilege then null;
  end;

  -- save_profile: B cannot take A's id; A's save lands only over the copy A last saw.
  begin
    perform public.save_profile(pa, 'x', '{}', '{}', now(), null);
    raise exception 'FAIL: B saves over A''s profile';
  exception when unique_violation then null;
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  if public.save_profile(pa, 'Asha', '{}', '{"v":2}', '2030-01-01T00:00:00Z', '2001-01-01T00:00:00Z') then
    raise exception 'FAIL: a stale save landed';
  end if;
  select to_jsonb(p.state) into j from public.profiles p where id = pa;
  if j <> '{"secret":1}'::jsonb then raise exception 'FAIL: a stale save changed the row'; end if;
  update public.profiles set updated_at = '2020-01-01T00:00:00Z' where id = pa;
  if not public.save_profile(pa, 'Asha', '{}', '{"secret":1,"v":2}', '2030-01-01T00:00:00Z', '2020-01-01T00:00:00Z') then
    raise exception 'FAIL: a save over the copy it saw was refused';
  end if;

  -- As the coach: a class with a server-made code, and the limit of three.
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', c::text, true);
  insert into public.classes (name, coach_name, code) values ('Tigers', 'Ravi', 'AAAAA') returning id, code into k, kcode;
  if kcode !~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$' or kcode = 'AAAAA' then raise exception 'FAIL: class code %', kcode; end if;
  insert into public.classes (name, coach_name) values ('Two', 'Ravi'), ('Three', 'Ravi');
  begin
    insert into public.classes (name, coach_name) values ('Four', 'Ravi');
  exception when others then ok_limit := sqlerrm = 'limit';
  end;
  if not ok_limit then raise exception 'FAIL: a fourth class was allowed'; end if;
  -- An archived class coming back counts too.
  update public.classes set archived = true where name = 'Two' returning id into k2;
  insert into public.classes (name, coach_name) values ('Four', 'Ravi');
  ok_limit := false;
  begin
    update public.classes set archived = false where id = k2;
  exception when others then ok_limit := sqlerrm = 'limit';
  end;
  if not ok_limit then raise exception 'FAIL: an archived class came back as a fourth'; end if;
  -- Owner and code stay as the server made them.
  begin
    update public.classes set code = 'ZZZZZ' where id = k;
    raise exception 'FAIL: the coach changed a class code';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.classes set owner = a where id = k;
    raise exception 'FAIL: the coach gave a class away';
  exception when insufficient_privilege then null;
  end;
  -- Not even the database's own role changes a code or an owner: the trigger refuses.
  perform set_config('role', admin, true);
  begin
    update public.classes set code = 'ZZZZZ' where id = k;
    raise exception 'FAIL: a class code changed';
  exception when others then if sqlerrm <> 'denied' then raise; end if;
  end;
  begin
    update public.classes set owner = a where id = k;
    raise exception 'FAIL: a class changed hands';
  exception when others then if sqlerrm <> 'denied' then raise; end if;
  end;
  perform set_config('role', 'authenticated', true);

  -- Logged out: class_by_code gives only the name and the coach's name.
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
  select to_jsonb(r) into j from public.class_by_code(lower(kcode)) r;
  if j is distinct from jsonb_build_object('name', 'Tigers', 'coach_name', 'Ravi') then raise exception 'FAIL: class_by_code gave %', j; end if;
  begin
    perform 1 from public.classes;
    raise exception 'FAIL: anon reads classes';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.join_class(kcode, pa);
    raise exception 'FAIL: anon joins a class';
  exception when insufficient_privilege then null;
  end;
  perform set_config('role', 'authenticated', true);

  -- A and B join. Only the profile's owner can join it.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', b::text, true);
  begin
    perform public.join_class(kcode, pa);
    raise exception 'FAIL: B joined A''s profile';
  exception when others then if sqlerrm <> 'denied' then raise; end if;
  end;
  begin
    insert into public.members (profile_id, class_id) values (pb, k);
    raise exception 'FAIL: a member joins without join_class';
  exception when insufficient_privilege then null;
  end;
  perform public.join_class(kcode, pb);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  perform public.join_class(kcode, pa);
  -- In the class: A's phone may put live data on its own channel.
  perform set_config('realtime.topic', 'live:' || pa, true);
  insert into realtime.messages (topic, extension, event, payload, private) values ('live:' || pa, 'presence', 'track', '{}', true);

  -- The coach: reads the summary and the member list, never the saved state; gives homework to A only and nudges A.
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', c::text, true);
  select count(*) into n from public.student_stats where profile_id = pa;
  if n <> 1 then raise exception 'FAIL: the coach cannot read a member''s student_stats'; end if;
  select count(*) into n from public.profiles where id = pa;
  if n <> 0 then raise exception 'FAIL: the coach reads the saved state'; end if;
  select count(*) into n from public.class_members(k);
  if n <> 2 then raise exception 'FAIL: class_members gave % rows', n; end if;
  if private.coach_of(pa) is distinct from c then raise exception 'FAIL: live: the coach may not receive'; end if;
  insert into public.homework (class_id, profile_id, kind, target, count, due_day) values (k, pa, 'puzzles', 'fork', 5, 20000) returning id into hw_a;
  insert into public.nudges (homework_id, profile_id) values (hw_a, pa) returning id into nudge_a;
  insert into public.homework (class_id, profile_id, kind, target, count, due_day) values (k, null, 'game', 'coach', 1, 20000);
  -- A target is an id the app knows the shape of, never a message for the child.
  begin
    insert into public.homework (class_id, profile_id, kind, target, count, due_day) values (k, pa, 'lesson', 'Call me on 99999', 1, 20000);
    raise exception 'FAIL: a homework target that is free text';
  exception when check_violation then null;
  end;
  begin
    insert into public.homework (class_id, profile_id, kind, target, count, due_day) values (k, pa, 'game', 'fork', 1, 20000);
    raise exception 'FAIL: a coach game whose target is not coach';
  exception when check_violation then null;
  end;

  -- B, a classmate: nothing of A's.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', b::text, true);
  select count(*) into n from public.student_stats where profile_id = pa;
  if n <> 0 then raise exception 'FAIL: a classmate reads another member''s student_stats'; end if;
  select count(*) into n from public.homework where id = hw_a;
  if n <> 0 then raise exception 'FAIL: a classmate reads homework given to another'; end if;
  select count(*) into n from public.members where profile_id = pa;
  if n <> 0 then raise exception 'FAIL: a classmate reads another membership'; end if;
  select count(*) into n from public.class_members(k);
  if n <> 0 then raise exception 'FAIL: a classmate reads the member list'; end if;
  update public.nudges set seen = true where id = nudge_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: a classmate marks another''s nudge'; end if;
  if private.owns_profile(pa) or private.coach_of(pa) is not distinct from b then raise exception 'FAIL: live: a classmate may receive'; end if;
  begin
    insert into public.homework (class_id, profile_id, kind, target, count, due_day) values (k, null, 'lesson', 'pin', 1, 20000);
    raise exception 'FAIL: a student gives homework';
  exception when insufficient_privilege then null;
  end;

  -- A: sees the homework and the nudge, writes progress, marks the nudge seen, then leaves.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  select count(*) into n from public.homework where id = hw_a;
  if n <> 1 then raise exception 'FAIL: the student cannot read their homework'; end if;
  insert into public.homework_progress (homework_id, profile_id, done, total) values (hw_a, pa, 2, 5);
  update public.nudges set seen = true where id = nudge_a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL: the student cannot mark their nudge seen'; end if;
  select count(*) into n from public.class_of_profile(pa);
  if n <> 1 then raise exception 'FAIL: class_of_profile'; end if;
  delete from public.members where profile_id = pa;
  -- Out of the class: the server refuses A's live data, whatever the phone still thinks.
  begin
    insert into realtime.messages (topic, extension, event, payload, private) values ('live:' || pa, 'presence', 'track', '{}', true);
    raise exception 'FAIL: live data is taken from a profile in no class';
  exception when insufficient_privilege then null;
  end;

  -- After A left, the coach reads nothing of A's.
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', c::text, true);
  select count(*) into n from public.student_stats where profile_id = pa;
  if n <> 0 then raise exception 'FAIL: the coach reads student_stats after the student left'; end if;
  if private.coach_of(pa) is not null then raise exception 'FAIL: live: the coach may still receive after the student left'; end if;

  raise exception 'RLS OK';
end
$rls$;
