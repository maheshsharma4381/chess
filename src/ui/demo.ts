// The board on the first screen: a short game where the learner slips, and the coach says why (spec 2026-12-29 login first).
// The reason is computed from facts like every other one (AGENTS.md); the two engine lines were checked with Stockfish 19, depth 16.
import { Chess } from 'chess.js';
import type { Lang } from '../core/types.ts';
import { facts } from '../core/facts.ts';
import { spokenMove, words } from '../core/explain.ts';
import { t } from '../content/i18n/index.ts';
import type { Arrow } from './bits.tsx';

export const DEMO = { line: ['e4', 'e5', 'Nf3', 'Nc6'], slip: 'Nh4', reply: 'Qxh4', better: 'd4' };
const BEFORE = [{ cp: 30, pv: ['d2d4'] }], AFTER = [{ cp: 631, pv: ['d8h4'] }];

export interface DemoPiece { id: string; k: string; sq: string }
export interface Frame { pieces: DemoPiece[]; last?: [string, string]; arrow?: Arrow; tone: '' | 'stop' | 'good'; say: string; ms: number }

/** Where the coach has stopped the game and gives the reason: the one frame shown when motion is reduced. */
export const STOP_FRAME = DEMO.line.length + 2;

export function demoFrames(lang: Lang): Frame[] {
  const g = new Chess();
  const start: DemoPiece[] = g.board().flat().flatMap(p => (p ? [{ id: p.square, k: p.color + p.type, sq: p.square }] : []));
  // No move of the demo captures, so moving a piece is only a new square for the same id.
  const moved = (ps: DemoPiece[], from: string, to: string) => ps.map(p => (p.sq === from ? { ...p, sq: to } : p));
  const intro = t(lang, 'ui.wlc.demo.intro');
  const out: Frame[] = [{ pieces: start, tone: '', say: intro, ms: 1200 }];
  for (const san of DEMO.line) {
    const m = g.move(san);
    out.push({ pieces: moved(out.at(-1)!.pieces, m.from, m.to), last: [m.from, m.to], tone: '', say: intro, ms: 1000 });
  }
  const fen = g.fen(), before = out.at(-1)!;
  const slip = new Chess(fen).move(DEMO.slip), better = new Chess(fen).move(DEMO.better);
  const why = facts({ fen, move: slip.from + slip.to, before: BEFORE, after: AFTER })[0]!;
  const bad = { pieces: moved(before.pieces, slip.from, slip.to), last: [slip.from, slip.to] as [string, string], tone: 'stop' as const };
  out.push({ ...bad, say: t(lang, 'ui.wlc.demo.stop'), ms: 1600 });
  out.push({ ...bad, arrow: ['d8', 'h4', '#c23428'], say: t(lang, `facts.${why.id}.say`, words(why.vars, lang)), ms: 6500 });
  out.push({ ...before, say: t(lang, 'ui.wlc.demo.back'), ms: 1600 });
  out.push({
    pieces: moved(before.pieces, better.from, better.to), last: [better.from, better.to], tone: 'good',
    say: t(lang, 'ui.wlc.demo.better', { move: spokenMove(better.san, lang) }), ms: 4000
  });
  return out;
}
