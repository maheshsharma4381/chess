// "What were you thinking?" (spec 2027-01-01 good coach): the learner's own answer at a mistake, what the position says
// about it, and the habit many answers show. Everything said is computed from the position; the answer itself is the learner's.
import type { AppState, GameRecord, Thought } from './types.ts';
import { flip, load, pieces, play, VALUE, winsBy } from './facts.ts';
import { SLIP_LOSS } from './judge.ts';
import type { Review } from './review.ts';
import type { Square } from 'chess.js';

export const THOUGHTS: Thought[] = ['attack', 'defend', 'place', 'missed', 'hurry'];

/** The plies to ask about: the learner's own key moments that lost something. */
export function asksAt(r: GameRecord, rv: Review): number[] {
  if (!r.side || r.opp === 'friend' || rv.done !== rv.total) return [];
  return (rv.players[r.side]?.moments ?? []).filter(p => { const m = rv.moves[p]!; return ((m.attempt ?? m).loss ?? 0) >= SLIP_LOSS; });
}

export interface Reply { id: string; vars: Record<string, string> }

/** What the position says about the learner's reason for the move. `target` is a piece letter. */
export function replyTo(fen: string, uci: string, a: Thought): Reply {
  const say = (id: string, vars: Record<string, string> = {}): Reply => ({ id, vars });
  const g0 = load(fen), g = load(fen), m = play(g, uci);
  if (!m || a === 'missed' || a === 'hurry') return say(a === 'hurry' ? 'hurry' : 'missed');
  const me = m.color, them = me === 'w' ? 'b' : 'w';
  if (a === 'attack') {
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
    const top = flip(fen).moves({ verbose: true }).filter(winsBy).sort((x, y) => VALUE[y.captured!] - VALUE[x.captured!])[0];
    if (!top) return say('defendNone');
    const at = (top.isEnPassant() ? top.to[0]! + top.from[1]! : top.to) as Square, now = at === m.from ? m.to : at;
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
  const thought = THOUGHTS.reduce((a, b) => (n(b) > n(a) ? b : a));
  return n(thought) * 2 >= all.length ? { thought, n: n(thought), of: all.length } : null;
}
