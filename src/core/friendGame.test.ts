import { expect, test } from 'vitest';
import { act, AWAY_MS, codeName, GONE_MS, IDLE_MS, INVITE_MS, isKey, isNameCode, MAX_ROUNDS, nameCode, newGame, newKey, playText, settle, sit, viewOf, type FriendGame, type Minutes } from './friendGame.ts';
import { raw } from '../content/i18n/index.ts';

const face = (name = 'hi1') => ({ name, avatar: { piece: 'n', colour: 'gold' } as const });
const made = (mins: Minutes = 0) => newGame({ id: 'g', owner: 'u', invite: 'I', key: 'H', mins, side: 'w', face: face() }, 0);
function playing(mins: Minutes = 0): FriendGame { const g = made(mins); sit(g, 'G', face('en2'), 0); act(g, 'h', { do: 'admit' }, 0); return g; }
const mv = (g: FriendGame, w: 'h' | 'g', uci: string, now: number, end?: 'mate' | 'draw') => act(g, w, { do: 'move', round: g.round, n: g.moves.length, uci, ...(end && { end }) }, now);

test('a link seats one friend; the same phone may ask again, a second person gets nothing', () => {
  const g = made();
  expect(sit(g, 'G', face(), 5)).toBe(true);
  expect(sit(g, 'G', face(), 6)).toBe(true);
  expect(sit(g, 'X', face(), 7)).toBe(false);
  expect(g.state).toBe('came');
});

test('nobody plays before the inviter lets them in, and the guest cannot let themselves in', () => {
  const g = made(); sit(g, 'G', face(), 0);
  act(g, 'g', { do: 'admit' }, 1); expect(g.state).toBe('came');
  mv(g, 'h', 'e2e4', 2); expect(g.moves).toEqual([]);
  act(g, 'h', { do: 'quit' }, 3); expect([g.state, g.why]).toEqual(['closed', 'refused']);
});

test('a link older than a day opens nothing', () => {
  const g = made();
  expect(sit(g, 'G', face(), INVITE_MS + 1)).toBe(false);
  expect([g.state, g.why]).toEqual(['closed', 'old']);
});

test('a move counts once, in turn, and only in the shape of a move', () => {
  const g = playing();
  mv(g, 'h', 'e2e4', 1);
  act(g, 'h', { do: 'move', round: 1, n: 0, uci: 'd2d4' }, 2); // a late copy
  expect(g.moves).toEqual(['e2e4']);
  expect(() => act(g, 'h', { do: 'move', round: 1, n: 1, uci: 'd2d4' }, 3)).toThrow('denied');
  expect(() => mv(g, 'g', 'hello', 4)).toThrow('denied');
  act(g, 'g', { do: 'move', round: 0, n: 1, uci: 'e7e5' }, 5); // another round
  expect(g.moves).toEqual(['e2e4']);
  mv(g, 'g', 'e7e5', 6); expect(g.moves).toHaveLength(2);
});

test('mate goes to the one who moved; a draw to nobody; resigning to the other', () => {
  const a = playing(); mv(a, 'h', 'e2e4', 1, 'mate'); expect([a.state, a.winner, a.why]).toEqual(['over', 'w', 'mate']);
  const b = playing(); mv(b, 'h', 'e2e4', 1, 'draw'); expect([b.winner, b.why]).toEqual([null, 'draw']);
  const c = playing(); act(c, 'h', { do: 'resign' }, 1); expect([c.winner, c.why]).toEqual(['b', 'resign']);
});

test('a draw needs both; moving on turns an offer down', () => {
  const g = playing();
  act(g, 'h', { do: 'draw' }, 1); expect(viewOf(g, 'g', 1).draw).toBe('friend'); expect(viewOf(g, 'h', 1).draw).toBe('me');
  mv(g, 'h', 'e2e4', 2); expect(g.draw).toBe('h'); // one's own move keeps one's offer
  mv(g, 'g', 'e7e5', 3); expect(g.draw).toBeNull();
  act(g, 'g', { do: 'draw' }, 4); act(g, 'h', { do: 'nodraw' }, 5); expect(g.state).toBe('playing');
  act(g, 'g', { do: 'draw' }, 6); act(g, 'h', { do: 'draw' }, 7); expect([g.state, g.winner, g.why]).toEqual(['over', null, 'draw']);
});

test('the clock starts after both first moves and counts only the player to move', () => {
  const g = playing(10);
  mv(g, 'h', 'e2e4', 9e4); act(g, 'h', { do: 'here' }, 18e4); mv(g, 'g', 'e7e5', 18e4);
  expect(g.ms).toEqual({ w: 6e5, b: 6e5 });
  act(g, 'h', { do: 'here' }, 19e4);
  expect(viewOf(g, 'h', 19e4)).toMatchObject({ ms: { w: 59e4, b: 6e5 }, running: 'w' });
  mv(g, 'h', 'g1f3', 2e5); expect(g.ms.w).toBe(58e4);
});

/** Both phones send a sign of life every 10 seconds, up to `to`. */
function beat(g: FriendGame, from: number, to: number, who: ('h' | 'g')[] = ['h', 'g']) { for (let x = from; x <= to; x += 1e4) for (const w of who) act(g, w, { do: 'here' }, x); }

test('time runs out for a player who is there', () => {
  const g = playing(10); mv(g, 'h', 'e2e4', 0); mv(g, 'g', 'e7e5', 0);
  beat(g, 0, 59e4); expect(g.state).toBe('playing');
  beat(g, 6e5, 6e5); expect([g.state, g.winner, g.why, g.ms.w]).toEqual(['over', 'b', 'time', 0]);
});

test('a lost connection stops the clock; coming back within three minutes goes on, staying away loses', () => {
  const g = playing(10); mv(g, 'h', 'e2e4', 0); mv(g, 'g', 'e7e5', 0);
  beat(g, 0, 1e5, ['g']); // the host (White, to move) was last seen at 0
  expect(viewOf(g, 'g', 1e5)).toMatchObject({ here: false, running: null, ms: { w: 6e5 }, awayLeft: AWAY_MS - 1e5 });
  act(g, 'h', { do: 'here' }, 1e5);
  expect(viewOf(g, 'h', 1e5)).toMatchObject({ ms: { w: 6e5 }, running: 'w' });
  // The three minutes are for the whole game: 100 seconds are used.
  beat(g, 1e5, 1e5 + 8e4, ['g']); expect(g.state).toBe('playing');
  beat(g, 1e5 + 81e3, 1e5 + 81e3, ['g']); expect([g.state, g.winner, g.why]).toEqual(['over', 'b', 'left']);
  expect(GONE_MS).toBeLessThan(AWAY_MS);
});

test('without a clock nobody loses by leaving; after three days the game closes with no result', () => {
  const g = playing(); mv(g, 'h', 'e2e4', 0);
  settle(g, IDLE_MS); expect(g.state).toBe('playing');
  settle(g, IDLE_MS + 1); expect([g.state, g.winner, g.why]).toEqual(['closed', null, 'old']);
});

test('only ready-made messages, one in three seconds', () => {
  const g = playing();
  act(g, 'h', { do: 'say', m: 1 }, 5e3); act(g, 'h', { do: 'say', m: 2 }, 6e3); act(g, 'g', { do: 'say', m: 9 }, 9e3);
  expect(viewOf(g, 'g', 9e3).say).toEqual({ n: 1, me: false, m: 1 });
});

test('playing again needs both, and the colours change', () => {
  const g = playing(10); act(g, 'h', { do: 'resign' }, 1);
  act(g, 'h', { do: 'again' }, 2); expect(viewOf(g, 'g', 2).again).toEqual({ me: false, friend: true });
  act(g, 'g', { do: 'again' }, 3);
  expect(viewOf(g, 'h', 3)).toMatchObject({ state: 'playing', round: 2, side: 'b', moves: [], why: null, ms: { w: 6e5 } });
  g.round = MAX_ROUNDS; act(g, 'h', { do: 'resign' }, 4); act(g, 'h', { do: 'again' }, 5); act(g, 'g', { do: 'again' }, 6);
  expect(g.state).toBe('over');
});

test('a view never carries a key, the link or the account', () => {
  const g = playing(), v = JSON.stringify(viewOf(g, 'g', 1));
  for (const x of ['"key"', 'invite', 'owner']) expect(v).not.toContain(x);
});

test('keys are 20 letters; the message carries the link', () => {
  const k = newKey(); expect(isKey(k)).toBe(true); expect(isKey('abc')).toBe(false); expect(newKey()).not.toBe(k);
  for (const l of ['hi', 'en'] as const) expect(playText(l, 'https://x.test/', k)).toContain(`https://x.test/#play=${k}`);
});

test('a typed name never goes: one from our list goes instead, and reads the same on the other phone', () => {
  for (const l of ['hi', 'en'] as const) {
    const all = raw<string[]>(l, 'ui.funNames');
    expect(all).toHaveLength(8);
    all.forEach((n, i) => { expect(nameCode(n, 'en')).toBe(l + i); expect(codeName(l + i)).toBe(n); });
  }
  const c = nameCode('Rahul Sharma', 'hi', 0.5); expect(isNameCode(c)).toBe(true); expect(codeName(c)).not.toContain('Rahul');
  expect(codeName('Rahul')).toBe('');
  // Two players never carry the same name.
  expect(nameCode(codeName('hi1'), 'hi', 0, 'hi1')).toBe('hi2'); expect(nameCode(codeName('en7'), 'hi', 0, 'en7')).toBe('en0'); expect(nameCode('Rahul', 'hi', 0, 'hi0')).toBe('hi1');
});
