// A live game with a friend by a link (spec 2027-01-01 friend live): the rules the server keeps. The pretend server runs this
// file; supabase/migrations/0005_friend_games.sql says the same in SQL. The server does not know chess: both phones check every
// move with chess.js, and a move that cannot be stops the game.
import type { Color, Lang } from './types.ts';
import type { Avatar } from '../data/store.ts';
import { raw, t } from '../content/i18n/index.ts';

export type Who = 'h' | 'g'; // host (who invites) and guest
export type FriendState = 'invited' | 'came' | 'playing' | 'over' | 'closed';
export type EndWhy = 'mate' | 'draw' | 'time' | 'left' | 'resign';
export type CloseWhy = 'cancelled' | 'refused' | 'left' | 'broken' | 'old';
export const MINUTES = [0, 10, 15] as const;
export type Minutes = typeof MINUTES[number];
/** What a phone sends: a name as its number in our own list (never what was typed), and the picture. */
export interface Face { name: string; avatar: Avatar }
export interface Seat extends Face { key: string; seen: number; away: number; said: number }
export interface FriendGame {
  id: string; owner: string; invite: string; expires: number; state: FriendState; mins: Minutes;
  hostSide: Color; round: number; moves: string[]; ms: Record<Color, number>; movedAt: number;
  draw: Who | null; say: { n: number; who: Who; m: number } | null; winner: Color | null; why: EndWhy | CloseWhy | null;
  again: Record<Who, boolean>; host: Seat; guest: Seat | null; touched: number;
}
export type Act =
  | { do: 'here' } | { do: 'admit' } | { do: 'quit' }
  | { do: 'move'; round: number; n: number; uci: string; end?: 'mate' | 'draw' }
  | { do: 'say'; m: number } | { do: 'draw' } | { do: 'nodraw' } | { do: 'resign' } | { do: 'broken' } | { do: 'again' };
/** What one player sees. Nothing in it can open the other player's seat. */
export interface FriendView {
  /** The server's time: an answer older than the one shown is dropped. */
  at: number;
  me: Who; state: FriendState; mins: Minutes; round: number; side: Color; moves: string[];
  ms: Record<Color, number>; running: Color | null;
  friend: Face | null; here: boolean; awayLeft: number;
  draw: 'me' | 'friend' | null; say: { n: number; me: boolean; m: number } | null;
  winner: Color | null; why: EndWhy | CloseWhy | null; again: { me: boolean; friend: boolean };
}

const MIN = 6e4, DAY = 864e5;
export const INVITE_MS = DAY, IDLE_MS = 3 * DAY, KEEP_MS = 7 * DAY, AWAY_MS = 3 * MIN, GONE_MS = 25e3, SAY_MS = 3e3;
export const SAYS = 5, MAX_ROUNDS = 20, MAX_MOVES = 600, OPEN_INVITES = 3, GAMES_A_DAY = 20;
const other = (c: Color): Color => c === 'w' ? 'b' : 'w', foe = (w: Who): Who => w === 'h' ? 'g' : 'h';
const sideOf = (g: FriendGame, w: Who): Color => w === 'h' ? g.hostSide : other(g.hostSide);
const turnOf = (g: FriendGame): Color => g.moves.length % 2 ? 'b' : 'w';
const seatOf = (g: FriendGame, w: Who): Seat | null => w === 'h' ? g.host : g.guest;
/** The clock runs from White's second move on, so nobody loses time before both are at the board. */
const timed = (g: FriendGame) => g.state === 'playing' && g.mins > 0 && g.moves.length > 1;
/** When the clock of the player to move stopped: now, or the last sign of life of a phone that has gone. */
function stopAt(g: FriendGame, now: number): number {
  const s = seatOf(g, sideOf(g, 'h') === turnOf(g) ? 'h' : 'g')!;
  return now - s.seen > GONE_MS ? Math.max(s.seen, g.movedAt) : now;
}
function over(g: FriendGame, winner: Color | null, why: EndWhy) { g.state = 'over'; g.winner = winner; g.why = why; g.draw = null; }
function close(g: FriendGame, why: CloseWhy) { g.state = 'closed'; g.why = why; g.draw = null; }

/** What time alone has decided: an old link, a game nobody goes on with, a clock that ran out, a player who did not come back. */
export function settle(g: FriendGame, now: number): void {
  if ((g.state === 'invited' || g.state === 'came') && now > g.expires) return close(g, 'old');
  if (g.state !== 'playing') return;
  if (now - g.movedAt > IDLE_MS) return close(g, 'old');
  if (!timed(g)) return;
  const c = turnOf(g), stop = stopAt(g, now), s = seatOf(g, sideOf(g, 'h') === c ? 'h' : 'g')!;
  if (g.ms[c] - (stop - g.movedAt) <= 0) { g.ms[c] = 0; over(g, other(c), 'time'); }
  else if (stop < now && s.away + now - stop > AWAY_MS) over(g, other(c), 'left');
}

/** A sign of life. Coming back gives the time away back to the clock, out of the player's three minutes. */
function seen(g: FriendGame, w: Who, now: number) {
  const s = seatOf(g, w)!;
  if (timed(g) && sideOf(g, w) === turnOf(g)) { const gap = now - stopAt(g, now); s.away += gap; g.movedAt += gap; }
  s.seen = now;
}

function begin(g: FriendGame, now: number) {
  Object.assign(g, { state: 'playing', round: g.round + 1, moves: [], ms: { w: g.mins * MIN, b: g.mins * MIN }, movedAt: now, draw: null, winner: null, why: null, again: { h: false, g: false } });
  g.host.away = 0; g.guest!.away = 0;
}

export const newGame = (x: { id: string; owner: string; invite: string; key: string; mins: Minutes; side: Color; face: Face }, now: number): FriendGame => ({
  id: x.id, owner: x.owner, invite: x.invite, expires: now + INVITE_MS, state: 'invited', mins: x.mins, hostSide: x.side, round: 0, moves: [],
  ms: { w: 0, b: 0 }, movedAt: now, draw: null, say: null, winner: null, why: null, again: { h: false, g: false },
  host: { ...x.face, key: x.key, seen: now, away: 0, said: 0 }, guest: null, touched: now,
});

/** The link works once. The same phone asking again (its first answer was lost) gets the same seat. */
export function sit(g: FriendGame, key: string, face: Face, now: number): boolean {
  settle(g, now);
  if (g.guest?.key === key) return true;
  if (g.state !== 'invited' || g.guest) return false;
  g.guest = { ...face, key, seen: now, away: 0, said: 0 }; g.state = 'came'; g.touched = now;
  return true;
}

export function act(g: FriendGame, w: Who, a: Act, now: number): void {
  settle(g, now);
  seen(g, w, now);
  const mine = sideOf(g, w), playing = g.state === 'playing';
  switch (a.do) {
    case 'here': return;
    case 'admit': if (g.state === 'came' && w === 'h') begin(g, now); break;
    case 'quit':
      if (g.state === 'invited') close(g, 'cancelled');
      else if (g.state === 'came') close(g, w === 'h' ? 'refused' : 'left');
      else if (g.state === 'over') { g.state = 'closed'; }
      break;
    case 'move': {
      // A repeat or a late copy changes nothing: only the next move of this round counts.
      if (!playing || a.round !== g.round || a.n !== g.moves.length) return;
      if (turnOf(g) !== mine || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(a.uci) || g.moves.length >= MAX_MOVES) throw new Error('denied');
      if (timed(g)) g.ms[mine] -= now - g.movedAt;
      g.moves.push(a.uci); g.movedAt = now;
      if (g.draw !== w) g.draw = null;
      if (a.end) over(g, a.end === 'mate' ? mine : null, a.end);
      break;
    }
    case 'say': {
      const s = seatOf(g, w)!;
      if (!(playing || g.state === 'over') || !Number.isInteger(a.m) || a.m < 0 || a.m >= SAYS || now - s.said < SAY_MS) return;
      s.said = now; g.say = { n: (g.say?.n ?? 0) + 1, who: w, m: a.m };
      break;
    }
    case 'draw': if (playing) { if (g.draw === foe(w)) over(g, null, 'draw'); else g.draw = w; } break;
    case 'nodraw': if (playing && g.draw === foe(w)) g.draw = null; break;
    case 'resign': if (playing) over(g, other(mine), 'resign'); break;
    case 'broken': if (playing) close(g, 'broken'); break;
    case 'again':
      if (g.state !== 'over' || g.round >= MAX_ROUNDS) return;
      g.again[w] = true;
      if (g.again[foe(w)]) { g.hostSide = other(g.hostSide); begin(g, now); }
  }
  g.touched = now;
}

export function viewOf(g: FriendGame, w: Who, now: number): FriendView {
  const f = seatOf(g, foe(w)), c = turnOf(g), on = timed(g), stop = on ? stopAt(g, now) : now, ms = { ...g.ms };
  if (on) ms[c] = Math.max(0, ms[c] - (stop - g.movedAt));
  return {
    at: now, me: w, state: g.state, mins: g.mins, round: g.round, side: sideOf(g, w), moves: [...g.moves], ms, running: on && stop === now ? c : null,
    friend: f && { name: f.name, avatar: f.avatar }, here: !!f && now - f.seen <= GONE_MS,
    awayLeft: on && stop < now ? Math.max(0, AWAY_MS - (seatOf(g, sideOf(g, 'h') === c ? 'h' : 'g')!.away + now - stop)) : 0,
    draw: g.draw && (g.draw === w ? 'me' : 'friend'), say: g.say && { n: g.say.n, me: g.say.who === w, m: g.say.m },
    winner: g.winner, why: g.why, again: { me: g.again[w], friend: g.again[foe(w)] },
  };
}

// ---- keys, the link and the name that is sent ----
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** 20 letters (100 bits), made on the phone: nobody can guess a link or a seat. */
export const newKey = (): string => Array.from(crypto.getRandomValues(new Uint8Array(20)), b => LETTERS[b % 32]).join('');
export const PLAY_HASH = '#play=';
export const isKey = (s: string | null | undefined): s is string => !!s && /^[A-HJ-NP-Z2-9]{20}$/.test(s);
export const playLink = (url: string, key: string): string => url + PLAY_HASH + key;
export const playText = (lang: Lang, url: string, key: string): string => t(lang, 'ui.friendLive.waText', { link: playLink(url, key) });

const names = (l: Lang) => raw<string[]>(l, 'ui.funNames');
/** The code of a name from our list ('hi1'). A name someone typed never leaves the phone: one from the list goes instead.
    `not`: the other player's code, so the two never have the same name. */
export function nameCode(name: string, lang: Lang, pick = Math.random(), not = ''): string {
  const own = (['hi', 'en'] as Lang[]).map(l => ({ l, i: names(l).indexOf(name) })).find(x => x.i >= 0);
  const { l, i } = own ?? { l: lang, i: Math.floor(pick * names(lang).length) };
  return l + (l + i === not ? (i + 1) % names(l).length : i);
}
export const isNameCode = (c: string): boolean => /^(hi|en)[0-7]$/.test(c);
export const codeName = (c: string): string => isNameCode(c) ? names(c.slice(0, 2) as Lang)[Number(c[2])] ?? '' : '';
