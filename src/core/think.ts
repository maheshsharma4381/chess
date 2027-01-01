// "What were you thinking?" (spec 2027-01-01 good coach): the learner's own answer at a mistake, what the position says
// about it, and the habit many answers show. Everything said is computed from the position; the answer itself is the learner's.
import type { AppState, GameRecord, Thought } from './types.ts';
import { flip, load, pieces, play, VALUE, winsBy } from './facts.ts';
import { SLIP_LOSS } from './judge.ts';
import type { Review } from './review.ts';
import type { Move, Square } from 'chess.js';
import type { About } from './own-words.ts';

/** The answers offered as buttons. */
export const THOUGHTS: Thought[] = ['attack', 'defend', 'place', 'missed', 'hurry'];
/** With those that only the learner's own words lead to (own-words.ts). */
const ALL: Thought[] = [...THOUGHTS, 'trade', 'king', 'unsure'];

/** The plies to ask about: the learner's own key moments that lost something. */
export function asksAt(r: GameRecord, rv: Review): number[] {
  if (!r.side || r.opp === 'friend' || rv.done !== rv.total) return [];
  return (rv.players[r.side]?.moments ?? []).filter(p => { const m = rv.moves[p]!; return ((m.attempt ?? m).loss ?? 0) >= SLIP_LOSS; });
}

export interface Reply { id: string; vars: Record<string, string> }

/** What the position says about the learner's reason for the move. `target` is a piece letter; `about`, what they named. */
export function replyTo(fen: string, uci: string, a: Thought, about: About = {}): Reply {
  const say = (id: string, vars: Record<string, string> = {}): Reply => ({ id, vars });
  const g0 = load(fen), g = load(fen), m = play(g, uci);
  if (!m || a === 'missed' || a === 'hurry' || a === 'unsure') return say(m || a !== 'missed' ? a : 'missed');
  const me = m.color, them = me === 'w' ? 'b' : 'w';
  const wins = flip(fen).moves({ verbose: true }).filter(winsBy), on = (x: Move) => (x.isEnPassant() ? x.to[0]! + x.from[1]! : x.to) as Square;
  if (a === 'trade') {
    const back = g.moves({ verbose: true }).filter(x => x.to === m.to && x.captured);
    if (m.captured) return say(back.length ? 'tradeYes' : 'attackTake');
    return say(back.some(x => VALUE[x.piece] === VALUE[m.piece]) && g.attackers(m.to, me).length ? 'tradeOffer' : 'tradeNo');
  }
  if (a === 'king') {
    if (g0.inCheck()) return say('defendCheck');
    if (m.san.startsWith('O')) return say('kingCastle');
    const mates = (x: typeof g) => x.moves().some(y => y.endsWith('#'));
    return say(mates(flip(fen)) && !mates(g) ? 'kingStop' : m.piece === 'k' ? 'kingMove' : 'kingNo');
  }
  if (a === 'attack') {
    const named = about.piece ?? (about.sq && g0.get(about.sq)?.color === them ? g0.get(about.sq)!.type : undefined);
    if (named) {
      if (named === m.captured) return say('attackTake');
      const hit = pieces(g, them).some(p => p.type === named && g.attackers(p.sq, me).length);
      if (!hit) return say('attackMiss', { target: named });
      if (named !== 'k') return say('attackYes', { target: named });
    }
    if (g.inCheck()) return say('attackCheck');
    if (m.captured) return say('attackTake');
    const hit = pieces(g, them).filter(p => {
      const before = g0.attackers(p.sq, me);
      return p.type !== 'k' && g.attackers(p.sq, me).some(s => !before.includes(s === m.to ? m.from : s));
    })
      .sort((x, y) => VALUE[y.type] - VALUE[x.type])[0];
    return hit ? say('attackYes', { target: hit.type }) : say('attackNo');
  }
  if (a === 'defend') {
    if (g0.inCheck()) return say('defendCheck');
    const named = about.piece ?? (about.sq && g0.get(about.sq)?.color === me ? g0.get(about.sq)!.type : undefined);
    const meant = wins.filter(x => about.sq ? on(x) === about.sq : !named || x.captured === named);
    if (named && named !== 'k' && !meant.length && pieces(g0, me).some(p => p.type === named)) return say('defendSafe', { target: named });
    const top = (meant.length ? meant : wins).sort((x, y) => VALUE[y.captured!] - VALUE[x.captured!])[0];
    if (!top) return say('defendNone');
    const at = on(top), now = at === m.from ? m.to : at;
    const still = g.moves({ verbose: true }).some(x => winsBy(x) && x.to === now);
    return say(still ? 'defendStill' : 'defendDone', { sq: now });
  }
  const room = (x: typeof g, s: Square) => x.moves({ square: s }).length;
  // With the same side to move before and after; while in check nothing can be compared.
  const more = !g0.inCheck() && !g.inCheck() && !g.isGameOver() && room(flip(g.fen()), m.to) > room(g0, m.from);
  return say(more ? 'placeYes' : 'placeNo');
}

const LAST = 12, MIN = 4;
/** The answer that makes up at least half of the last ones, once there are enough; newest games first. */
export function habitOf(s: AppState): { thought: Thought; n: number; of: number } | null {
  const all = s.games.flatMap(g => Object.entries(g.thoughts ?? {}).sort(([a], [b]) => Number(b) - Number(a)).map(([, v]) => v)).slice(0, LAST);
  if (all.length < MIN) return null;
  const n = (x: Thought) => all.filter(y => y === x).length;
  const thought = ALL.reduce((a, b) => (n(b) > n(a) ? b : a));
  return n(thought) * 2 >= all.length ? { thought, n: n(thought), of: all.length } : null;
}
