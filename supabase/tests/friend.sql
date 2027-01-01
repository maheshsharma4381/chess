-- Checks for supabase/migrations/0005_friend_games.sql (spec 2027-01-01 friend live). The rules are those of src/core/friendGame.ts.
-- Run the whole file as one statement (the SQL editor, or psql) after the migration. Like rls.sql it always ends by raising an
-- exception, so every row it made is rolled back. PASS is the error "FRIEND OK"; any other error names the rule that failed.
do $friend$
declare
  a uuid := gen_random_uuid();   -- the inviter's account
  link text := 'AAAAAAAAAAAAAAAAAAAA'; hk text := 'BBBBBBBBBBBBBBBBBBBB'; gk text := 'CCCCCCCCCCCCCCCCCCCC'; other text := 'DDDDDDDDDDDDDDDDDDDD';
  face jsonb := '{"piece":"n","colour":"gold","note":"never kept"}';
  g uuid; g2 uuid; j jsonb; n int;
  admin text := current_user;    -- the role this file runs as, to come back to
begin
  insert into auth.users (id, aud, role, email) values (a, 'authenticated', 'authenticated', a || '@friend.test');

  -- A guest cannot invite, and cannot read or write the table.
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('role', 'anon', true);
  begin
    perform public.friend_make(link, hk, 0, 'w', 'hi1', face); raise exception 'FAIL: a guest makes an invite';
  exception when insufficient_privilege then null; end;
  begin
    perform 1 from public.friend_games; raise exception 'FAIL: a guest reads the table';
  exception when insufficient_privilege then null; end;

  -- The inviter: only a name from the list, and no direct access either.
  perform set_config('role', admin, true);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  perform set_config('role', 'authenticated', true);
  begin
    perform 1 from public.friend_games; raise exception 'FAIL: an account reads the table';
  exception when insufficient_privilege then null; end;
  begin
    perform public.friend_make(link, hk, 0, 'w', 'Rahul', face); raise exception 'FAIL: a typed name is taken';
  exception when raise_exception then if sqlerrm <> 'bad game' then raise; end if; end;
  g := public.friend_make(link, hk, 10, 'w', 'hi1', face);
  perform public.friend_make(rpad('E', 20, 'E'), hk, 0, 'w', 'hi1', face);
  perform public.friend_make(rpad('F', 20, 'F'), hk, 0, 'w', 'hi1', face);
  begin
    perform public.friend_make(rpad('G', 20, 'G'), hk, 0, 'w', 'hi1', face); raise exception 'FAIL: a fourth open invite';
  exception when raise_exception then if sqlerrm <> 'limit' then raise; end if; end;

  -- The guest looks and joins; the link then opens for nobody else, but the same phone may ask again.
  perform set_config('role', admin, true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('role', 'anon', true);
  j := public.friend_look(link);
  if j #>> '{face,name}' <> 'hi1' or j #>> '{face,avatar,note}' is not null or (j ->> 'mins')::int <> 10 then raise exception 'FAIL: friend_look gives %', j; end if;
  if public.friend_join(link, gk, 'en2', face) <> g then raise exception 'FAIL: friend_join'; end if;
  if public.friend_join(link, gk, 'en2', face) <> g then raise exception 'FAIL: the same phone cannot ask again'; end if;
  begin
    perform public.friend_join(link, other, 'en3', face); raise exception 'FAIL: a second friend joins';
  exception when raise_exception then if sqlerrm <> 'gone' then raise; end if; end;
  if public.friend_look(link) is not null then raise exception 'FAIL: a used link still opens'; end if;
  begin
    perform public.friend_act(g, other, '{"do":"here"}'); raise exception 'FAIL: a wrong key opens the game';
  exception when raise_exception then if sqlerrm <> 'gone' then raise; end if; end;

  -- Only the inviter starts the game.
  j := public.friend_act(g, gk, '{"do":"admit"}');
  if j ->> 'state' <> 'came' then raise exception 'FAIL: the guest lets themselves in'; end if;
  j := public.friend_act(g, hk, '{"do":"admit"}');
  if j ->> 'state' <> 'playing' or j ->> 'side' <> 'w' or j #>> '{friend,name}' <> 'en2' then raise exception 'FAIL: admit gives %', j; end if;
  if j::text like '%' || gk || '%' or j::text like '%' || encode(sha256(convert_to(gk, 'UTF8')), 'hex') || '%' then raise exception 'FAIL: a key is sent out'; end if;

  -- Turns, a repeat, and a move that is not one.
  begin
    perform public.friend_act(g, gk, '{"do":"move","round":1,"n":0,"uci":"e7e5"}'); raise exception 'FAIL: a move out of turn';
  exception when raise_exception then if sqlerrm <> 'denied' then raise; end if; end;
  begin
    perform public.friend_act(g, hk, '{"do":"move","round":1,"n":0,"uci":"hello"}'); raise exception 'FAIL: free text as a move';
  exception when raise_exception then if sqlerrm <> 'denied' then raise; end if; end;
  perform public.friend_act(g, hk, '{"do":"move","round":1,"n":0,"uci":"f2f3"}');
  j := public.friend_act(g, hk, '{"do":"move","round":1,"n":0,"uci":"f2f3"}');
  if jsonb_array_length(j -> 'moves') <> 1 then raise exception 'FAIL: a repeated move counts twice'; end if;
  if j ->> 'running' is not null then raise exception 'FAIL: the clock runs before both first moves'; end if;
  j := public.friend_act(g, gk, '{"do":"move","round":1,"n":1,"uci":"e7e5"}');
  if j ->> 'running' is distinct from 'w' then raise exception 'FAIL: the clock does not run: %', j; end if;

  -- Messages: numbers only, one in three seconds. A draw needs both.
  j := public.friend_act(g, gk, '{"do":"say","m":1}');
  if j #>> '{say,m}' <> '1' or (j #>> '{say,me}')::boolean is not true then raise exception 'FAIL: say gives %', j; end if;
  j := public.friend_act(g, gk, '{"do":"say","m":2}');
  if j #>> '{say,m}' <> '1' then raise exception 'FAIL: two messages at once'; end if;
  j := public.friend_act(g, hk, '{"do":"say","m":"my phone is 98"}');
  if j #>> '{say,m}' <> '1' then raise exception 'FAIL: free text as a message'; end if;
  j := public.friend_act(g, gk, '{"do":"draw"}');
  if j ->> 'draw' <> 'me' or j ->> 'state' <> 'playing' then raise exception 'FAIL: a draw offer gives %', j; end if;
  j := public.friend_act(g, hk, '{"do":"nodraw"}');
  if j ->> 'draw' is not null then raise exception 'FAIL: a refused draw stays'; end if;

  -- The clock: a minute of thinking is taken from White.
  perform set_config('role', admin, true);
  update public.friend_games set moved_at = clock_timestamp() - interval '60 seconds', h_seen = clock_timestamp() where id = g;
  perform set_config('role', 'anon', true);
  j := public.friend_act(g, hk, '{"do":"move","round":1,"n":2,"uci":"g2g4"}');
  if (j #>> '{ms,w}')::int not between 535000 and 541000 then raise exception 'FAIL: the clock says %', j -> 'ms'; end if;

  -- Mate, then again only when both say yes, with the colours changed.
  j := public.friend_act(g, gk, '{"do":"move","round":1,"n":3,"uci":"d8h4","end":"mate"}');
  if j ->> 'state' <> 'over' or j ->> 'winner' <> 'b' or j ->> 'why' <> 'mate' then raise exception 'FAIL: mate gives %', j; end if;
  j := public.friend_act(g, hk, '{"do":"again"}');
  if j ->> 'state' <> 'over' then raise exception 'FAIL: one yes starts a new game'; end if;
  j := public.friend_act(g, gk, '{"do":"again"}');
  if j ->> 'state' <> 'playing' or j ->> 'side' <> 'w' or (j ->> 'round')::int <> 2 then raise exception 'FAIL: again gives %', j; end if;

  -- White (now the guest) is away for more than three minutes: the other player wins.
  perform public.friend_act(g, gk, '{"do":"move","round":2,"n":0,"uci":"e2e4"}');
  perform public.friend_act(g, hk, '{"do":"move","round":2,"n":1,"uci":"e7e5"}');
  perform set_config('role', admin, true);
  update public.friend_games set moved_at = clock_timestamp() - interval '200 seconds', g_seen = clock_timestamp() - interval '199 seconds' where id = g;
  perform set_config('role', 'anon', true);
  j := public.friend_act(g, hk, '{"do":"here"}');
  if j ->> 'why' is distinct from 'left' or j ->> 'winner' <> 'b' then raise exception 'FAIL: away gives %', j; end if;

  -- An old link is closed.
  perform set_config('role', admin, true);
  select id into g2 from public.friend_games where owner = a and state = 'invited' limit 1;
  update public.friend_games set expires_at = now() - interval '1 second' where id = g2;
  perform set_config('role', 'anon', true);
  if public.friend_act(g2, hk, '{"do":"here"}') ->> 'why' is distinct from 'old' then raise exception 'FAIL: an old link stays open'; end if;

  -- Nothing typed was kept, and the games go with the account.
  perform set_config('role', admin, true);
  select count(*) into n from public.friend_games where owner = a and (h_avatar ? 'note' or g_avatar ? 'note');
  if n <> 0 then raise exception 'FAIL: extra data is kept with the picture'; end if;
  delete from auth.users where id = a;
  select count(*) into n from public.friend_games where owner = a;
  if n <> 0 then raise exception 'FAIL: games stay after the account is deleted'; end if;

  raise exception 'FRIEND OK';
end
$friend$;
