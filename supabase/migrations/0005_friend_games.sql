-- A live game with a friend by a link (docs/superpowers/specs/2027-01-01-friend-live-design.md). The rules are those of
-- src/core/friendGame.ts, which the tests run; change both together.
-- The inviter has an account, the friend has none. Nobody reads or writes the table: each function checks the hash of a
-- 20-letter key that only that player's phone has. Kept about the friend: a name from the app's own list, and a picture.

create table public.friend_games (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users (id) on delete cascade,
  invite_hash text not null unique,
  expires_at timestamptz not null default now() + interval '24 hours',
  state text not null default 'invited' check (state in ('invited', 'came', 'playing', 'over', 'closed')),
  mins int not null check (mins in (0, 10, 15)),
  host_side text not null check (host_side in ('w', 'b')),
  round int not null default 0,
  moves text[] not null default '{}',
  w_ms bigint not null default 0,
  b_ms bigint not null default 0,
  moved_at timestamptz not null default now(),
  draw text check (draw in ('h', 'g')),
  say jsonb,
  winner text check (winner in ('w', 'b')),
  why text,
  again_h boolean not null default false,
  again_g boolean not null default false,
  h_key text not null, h_name text not null, h_avatar jsonb not null,
  h_seen timestamptz not null default now(), h_away bigint not null default 0, h_said timestamptz not null default 'epoch',
  g_key text, g_name text, g_avatar jsonb,
  g_seen timestamptz, g_away bigint not null default 0, g_said timestamptz not null default 'epoch',
  created_at timestamptz not null default now(),
  touched_at timestamptz not null default now()
);
create index friend_games_owner on public.friend_games (owner);
create index friend_games_touched on public.friend_games (touched_at);
alter table public.friend_games enable row level security;
revoke all on public.friend_games from public, anon, authenticated;

-- ── Helpers, out of the API's reach ──────────────────────────────────────────────────────────────

create function private.friend_hash(p text) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p, 'UTF8')), 'hex');
$$;

-- What a phone may send as a key, a name and a picture: never free text.
create function private.friend_check(p_key text, p_name text, p_avatar jsonb) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_key is null or p_key !~ '^[A-HJ-NP-Z2-9]{20}$' or p_name is null or p_name !~ '^(hi|en)[0-7]$'
     or p_avatar is null or jsonb_typeof(p_avatar) <> 'object'
     or coalesce(p_avatar ->> 'piece', '') !~ '^[kqrbnp]$'
     or coalesce(p_avatar ->> 'colour', '') not in ('gold', 'red', 'green', 'blue', 'purple', 'pink') then
    raise exception 'bad game';
  end if;
end $$;

create function private.friend_ms(p interval) returns bigint language sql immutable set search_path = '' as $$
  select round(extract(epoch from p) * 1000)::bigint;
$$;

-- The player to move: 'h' or 'g'.
create function private.friend_turn(g public.friend_games) returns text language sql immutable set search_path = '' as $$
  select case when (cardinality(g.moves) % 2 = 0) = (g.host_side = 'w') then 'h' else 'g' end;
$$;

create function private.friend_timed(g public.friend_games) returns boolean language sql immutable set search_path = '' as $$
  select g.state = 'playing' and g.mins > 0 and cardinality(g.moves) > 1;
$$;

-- When the clock of the player to move stopped: now, or the last sign of life of a phone gone for over 25 seconds.
create function private.friend_stop(g public.friend_games, p_now timestamptz) returns timestamptz
language sql immutable set search_path = '' as $$
  select case when p_now - s.seen > interval '25 seconds' then greatest(s.seen, g.moved_at) else p_now end
  from (select case when private.friend_turn(g) = 'h' then g.h_seen else g.g_seen end as seen) s;
$$;

-- What time alone has decided.
create function private.friend_settle(g public.friend_games, p_now timestamptz) returns public.friend_games
language plpgsql immutable set search_path = '' as $$
declare c text; loser_ms bigint; away bigint; stop timestamptz;
begin
  if g.state in ('invited', 'came') and p_now > g.expires_at then
    g.state := 'closed'; g.why := 'old'; g.draw := null; return g;
  end if;
  if g.state <> 'playing' then return g; end if;
  if p_now - g.moved_at > interval '3 days' then
    g.state := 'closed'; g.why := 'old'; g.draw := null; return g;
  end if;
  if not private.friend_timed(g) then return g; end if;
  c := case when cardinality(g.moves) % 2 = 0 then 'w' else 'b' end;
  stop := private.friend_stop(g, p_now);
  loser_ms := case when c = 'w' then g.w_ms else g.b_ms end - private.friend_ms(stop - g.moved_at);
  away := case when private.friend_turn(g) = 'h' then g.h_away else g.g_away end;
  if loser_ms <= 0 then
    if c = 'w' then g.w_ms := 0; else g.b_ms := 0; end if;
    g.state := 'over'; g.why := 'time';
  elsif stop < p_now and away + private.friend_ms(p_now - stop) > 180000 then
    g.state := 'over'; g.why := 'left';
  end if;
  if g.state = 'over' then g.winner := case when c = 'w' then 'b' else 'w' end; g.draw := null; end if;
  return g;
end $$;

create function private.friend_begin(g public.friend_games, p_now timestamptz) returns public.friend_games
language plpgsql immutable set search_path = '' as $$
begin
  g.state := 'playing'; g.round := g.round + 1; g.moves := '{}';
  g.w_ms := g.mins * 60000; g.b_ms := g.mins * 60000; g.moved_at := p_now;
  g.draw := null; g.winner := null; g.why := null; g.again_h := false; g.again_g := false; g.h_away := 0; g.g_away := 0;
  return g;
end $$;

-- The game as one player sees it: no key, no link, no account.
create function private.friend_view(g public.friend_games, w text, p_now timestamptz) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  f text := case when w = 'h' then 'g' else 'h' end;
  c text := case when cardinality(g.moves) % 2 = 0 then 'w' else 'b' end;
  timed boolean := private.friend_timed(g);
  stop timestamptz := p_now;
  f_seen timestamptz := case when w = 'h' then g.g_seen else g.h_seen end;
  away bigint;
begin
  if timed then
    stop := private.friend_stop(g, p_now);
    if c = 'w' then g.w_ms := greatest(0, g.w_ms - private.friend_ms(stop - g.moved_at));
    else g.b_ms := greatest(0, g.b_ms - private.friend_ms(stop - g.moved_at)); end if;
  end if;
  away := case when private.friend_turn(g) = 'h' then g.h_away else g.g_away end;
  return jsonb_build_object(
    'at', round(extract(epoch from p_now) * 1000)::bigint, 'me', w, 'state', g.state, 'mins', g.mins, 'round', g.round,
    'side', case when (w = 'h') = (g.host_side = 'w') then 'w' else 'b' end,
    'moves', to_jsonb(g.moves), 'ms', jsonb_build_object('w', g.w_ms, 'b', g.b_ms),
    'running', case when timed and stop = p_now then c end,
    'friend', case when w = 'g' then jsonb_build_object('name', g.h_name, 'avatar', g.h_avatar)
                   when g.g_key is not null then jsonb_build_object('name', g.g_name, 'avatar', g.g_avatar) end,
    'here', coalesce(p_now - f_seen <= interval '25 seconds', false),
    'awayLeft', case when timed and stop < p_now then greatest(0, 180000 - away - private.friend_ms(p_now - stop)) else 0 end,
    'draw', case when g.draw = w then 'me' when g.draw = f then 'friend' end,
    'say', case when g.say is not null then jsonb_build_object('n', g.say -> 'n', 'me', g.say ->> 'who' = w, 'm', g.say -> 'm') end,
    'winner', g.winner, 'why', g.why,
    'again', jsonb_build_object('me', case when w = 'h' then g.again_h else g.again_g end, 'friend', case when w = 'h' then g.again_g else g.again_h end));
end $$;

-- "Something changed", with nothing in it: the phone then asks for the game with its key.
create function private.friend_tell(p_id uuid) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, 'changed', 'friend:' || p_id::text, true);
exception when others then null; -- the game goes on without the live line: the phone asks every 3 seconds
end $$;

revoke all on function private.friend_hash(text), private.friend_check(text, text, jsonb), private.friend_ms(interval),
  private.friend_turn(public.friend_games), private.friend_timed(public.friend_games), private.friend_stop(public.friend_games, timestamptz),
  private.friend_settle(public.friend_games, timestamptz), private.friend_begin(public.friend_games, timestamptz),
  private.friend_view(public.friend_games, text, timestamptz), private.friend_tell(uuid) from public, anon, authenticated;

-- ── The four calls ───────────────────────────────────────────────────────────────────────────────

create function public.friend_make(p_invite text, p_key text, p_mins int, p_side text, p_name text, p_avatar jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := auth.uid(); made uuid;
begin
  if u is null then raise exception 'denied'; end if;
  perform private.friend_check(p_key, p_name, p_avatar);
  if p_invite is null or p_invite !~ '^[A-HJ-NP-Z2-9]{20}$' then raise exception 'bad game'; end if;
  -- One account's links wait for each other, so two at once cannot both see room for one more.
  perform pg_advisory_xact_lock(hashtextextended('friend:' || u::text, 0));
  delete from public.friend_games where touched_at < now() - interval '7 days';
  if (select count(*) from public.friend_games where owner = u and state in ('invited', 'came') and expires_at > now()) >= 3
     or (select count(*) from public.friend_games where owner = u and expires_at > now()) >= 20 then
    raise exception 'limit';
  end if;
  insert into public.friend_games (owner, invite_hash, mins, host_side, h_key, h_name, h_avatar)
  values (u, private.friend_hash(p_invite), p_mins, p_side, private.friend_hash(p_key), p_name,
          jsonb_build_object('piece', p_avatar ->> 'piece', 'colour', p_avatar ->> 'colour'))
  returning id into made;
  return made;
end $$;

create function public.friend_look(p_invite text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('face', jsonb_build_object('name', h_name, 'avatar', h_avatar), 'mins', mins)
  from public.friend_games where invite_hash = private.friend_hash(p_invite) and state = 'invited' and expires_at > now();
$$;

create function public.friend_join(p_invite text, p_key text, p_name text, p_avatar jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare g public.friend_games;
begin
  perform private.friend_check(p_key, p_name, p_avatar);
  select * into g from public.friend_games where invite_hash = private.friend_hash(p_invite) for update;
  if g.id is null then raise exception 'gone'; end if;
  -- The same phone asking again: its first answer was lost.
  if g.g_key = private.friend_hash(p_key) then return g.id; end if;
  if g.state <> 'invited' or g.g_key is not null or g.expires_at <= now() then raise exception 'gone'; end if;
  update public.friend_games set state = 'came', g_key = private.friend_hash(p_key), g_name = p_name,
    g_avatar = jsonb_build_object('piece', p_avatar ->> 'piece', 'colour', p_avatar ->> 'colour'), g_seen = now(), touched_at = now()
  where id = g.id;
  perform private.friend_tell(g.id);
  return g.id;
end $$;

create function public.friend_act(p_id uuid, p_key text, p_act jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  g public.friend_games; w text; f text; mine text; was text; n_now timestamptz; gap interval;
  act text := p_act ->> 'do'; changed boolean := false; uci text; m int;
begin
  select * into g from public.friend_games where id = p_id for update;
  if g.id is null then raise exception 'gone'; end if;
  w := case when g.h_key = private.friend_hash(p_key) then 'h' when g.g_key = private.friend_hash(p_key) then 'g' end;
  if w is null then raise exception 'gone'; end if;
  n_now := clock_timestamp(); -- after the lock: two calls at once are counted one after the other
  was := g.state;
  f := case when w = 'h' then 'g' else 'h' end;
  g := private.friend_settle(g, n_now);

  -- A sign of life. Coming back gives the time away back to the clock, out of the player's three minutes.
  if private.friend_timed(g) and private.friend_turn(g) = w then
    gap := n_now - private.friend_stop(g, n_now);
    g.moved_at := g.moved_at + gap;
    if w = 'h' then g.h_away := g.h_away + private.friend_ms(gap); else g.g_away := g.g_away + private.friend_ms(gap); end if;
  end if;
  if w = 'h' then g.h_seen := n_now; else g.g_seen := n_now; end if;
  mine := case when (w = 'h') = (g.host_side = 'w') then 'w' else 'b' end;

  if act = 'here' then null;
  elsif act = 'admit' then
    if g.state = 'came' and w = 'h' then g := private.friend_begin(g, n_now); changed := true; end if;
  elsif act = 'quit' then
    if g.state = 'invited' then g.state := 'closed'; g.why := 'cancelled'; changed := true;
    elsif g.state = 'came' then g.state := 'closed'; g.why := case when w = 'h' then 'refused' else 'left' end; changed := true;
    elsif g.state = 'over' then g.state := 'closed'; changed := true; end if;
  elsif act = 'move' then
    -- A repeat or a late copy changes nothing: only the next move of this round counts.
    if g.state = 'playing' and (p_act ->> 'round')::int = g.round and (p_act ->> 'n')::int = cardinality(g.moves) then
      uci := p_act ->> 'uci';
      if private.friend_turn(g) <> w or uci is null or uci !~ '^[a-h][1-8][a-h][1-8][qrbn]?$' or cardinality(g.moves) >= 600 then
        raise exception 'denied';
      end if;
      if private.friend_timed(g) then
        if mine = 'w' then g.w_ms := g.w_ms - private.friend_ms(n_now - g.moved_at);
        else g.b_ms := g.b_ms - private.friend_ms(n_now - g.moved_at); end if;
      end if;
      g.moves := g.moves || uci; g.moved_at := n_now;
      if g.draw = f then g.draw := null; end if;
      if p_act ->> 'end' in ('mate', 'draw') then
        g.state := 'over'; g.why := p_act ->> 'end'; g.draw := null;
        g.winner := case when p_act ->> 'end' = 'mate' then mine end;
      end if;
      changed := true;
    end if;
  elsif act = 'say' then
    m := case when p_act ->> 'm' ~ '^[0-4]$' then (p_act ->> 'm')::int end;
    if g.state in ('playing', 'over') and m is not null and n_now - (case when w = 'h' then g.h_said else g.g_said end) >= interval '3 seconds' then
      if w = 'h' then g.h_said := n_now; else g.g_said := n_now; end if;
      g.say := jsonb_build_object('n', coalesce((g.say ->> 'n')::int, 0) + 1, 'who', w, 'm', m);
      changed := true;
    end if;
  elsif act = 'draw' then
    if g.state = 'playing' then
      if g.draw = f then g.state := 'over'; g.why := 'draw'; g.winner := null; g.draw := null; else g.draw := w; end if;
      changed := true;
    end if;
  elsif act = 'nodraw' then
    if g.state = 'playing' and g.draw = f then g.draw := null; changed := true; end if;
  elsif act = 'resign' then
    if g.state = 'playing' then g.state := 'over'; g.why := 'resign'; g.draw := null; g.winner := case when mine = 'w' then 'b' else 'w' end; changed := true; end if;
  elsif act = 'broken' then
    if g.state = 'playing' then g.state := 'closed'; g.why := 'broken'; g.draw := null; changed := true; end if;
  elsif act = 'again' then
    if g.state = 'over' and g.round < 20 then
      if w = 'h' then g.again_h := true; else g.again_g := true; end if;
      if g.again_h and g.again_g then
        g.host_side := case when g.host_side = 'w' then 'b' else 'w' end;
        g := private.friend_begin(g, n_now);
      end if;
      changed := true;
    end if;
  else raise exception 'denied';
  end if;

  if changed or g.state <> was then g.touched_at := n_now; end if;
  update public.friend_games set state = g.state, host_side = g.host_side, round = g.round, moves = g.moves, w_ms = g.w_ms, b_ms = g.b_ms,
    moved_at = g.moved_at, draw = g.draw, say = g.say, winner = g.winner, why = g.why, again_h = g.again_h, again_g = g.again_g,
    h_seen = g.h_seen, h_away = g.h_away, h_said = g.h_said, g_seen = g.g_seen, g_away = g.g_away, g_said = g.g_said, touched_at = g.touched_at
  where id = g.id;
  if changed or g.state <> was then perform private.friend_tell(g.id); end if;
  return private.friend_view(g, w, n_now);
end $$;

revoke all on function public.friend_make(text, text, int, text, text, jsonb), public.friend_look(text),
  public.friend_join(text, text, text, jsonb), public.friend_act(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.friend_make(text, text, int, text, text, jsonb) to authenticated;
grant execute on function public.friend_look(text), public.friend_join(text, text, text, jsonb), public.friend_act(uuid, text, jsonb) to anon, authenticated;

-- ── Realtime: private channels friend:{game id} ──────────────────────────────────────────────────
-- Both phones may listen; the message is empty and only the server sends (there is no insert policy for this topic).
create policy "friend game: players listen" on realtime.messages for select to anon, authenticated using (
  realtime.messages.extension = 'broadcast' and split_part((select realtime.topic()), ':', 1) = 'friend');

-- ── Games go after 7 days ────────────────────────────────────────────────────────────────────────
-- Every new invite also clears old games. This makes it true when nobody invites; without pg_cron the rest still works.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('friend-games-old', '17 3 * * *', 'delete from public.friend_games where touched_at < now() - interval ''7 days''');
exception when others then raise notice 'pg_cron is not available: old friend games go when the next invite is made';
end $$;
