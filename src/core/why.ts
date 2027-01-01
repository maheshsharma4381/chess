// Why a move in the review is right or wrong (spec 2026-12-31): one sentence on what it did or what it lost, one on the
// better move, and the engine's line that shows it. Every reason is computed; none is guessed. Pure logic.
import type { Chess, Move, PieceSymbol, Square } from 'chess.js';
import { spokenMove, words } from './explain.ts';
import { centreDist, facts, flip, forkTargets, goodFacts, isPassed, load, pieces, pinBy, play, START, VALUE, winsBy, type Fact, type FactId, type FactInput } from './facts.ts';
import { phase } from './judge.ts';
import { quiet } from './quiet.ts';
import { attemptsOf, type Mark, type Review } from './review.ts';
import { raw, t } from '../content/i18n/index.ts';
import type { Color, GameRecord, Lang, Line } from './types.ts';

type Vars = Fact['vars'];
interface Reason { id: string; vars: Vars }
/** A line to play on the board: the first move is the mistake itself (`bad`) or the better one. */
export interface Ahead { fen: string; moves: string[]; bad: boolean }
export interface Told { lines: string[]; ahead: Ahead | null }

const PRAISED: Mark[] = ['great', 'best', 'good', 'ok'];
/** The longest line shown, in half-moves with the move itself. */
const AHEAD = 7;

/**
 * What `me` has lost and won once the captures of a line have ended: pieces of the same kind on both sides cancel out.
 * A line that stops in the middle of an exchange is read only up to the last quiet move.
 */
function balance(fen: string, line: string[], me: Color): { lost: PieceSymbol[]; won: PieceSymbol[]; net: number } {
  const g = load(fen), all: Move[] = [];
  for (const u of line) { const m = play(g, u); if (!m) break; all.push(m); }
  // The position after the last move is quiet only when it was no capture.
  while (all.length > 1 && all.at(-1)!.captured) all.pop();
  const lost: PieceSymbol[] = [], won: PieceSymbol[] = [];
  let net = 0;
  for (const m of all) {
    const gain = (m.captured ? VALUE[m.captured] : 0) + (m.promotion ? VALUE[m.promotion] - 1 : 0);
    net += m.color === me ? gain : -gain;
    if (m.captured) (m.color === me ? won : lost).push(m.captured);
  }
  for (const p of [...won]) if (lost.includes(p)) { lost.splice(lost.indexOf(p), 1); won.splice(won.indexOf(p), 1); }
  const dear = (a: PieceSymbol, b: PieceSymbol) => VALUE[b] - VALUE[a];
  return { lost: lost.sort(dear), won: won.sort(dear), net };
}

/** Whether one of its own guards the piece of `c` on `s`. */
const guarded = (g: Chess, c: Color, s: Square) => g.attackers(s, c).length > 0;
/** A pawn in front of anything but its king is not worth calling pinned: Bc4 does not "pin" f7 to the knight on g8. */
const realPin = (pinned: unknown, behind: unknown) => pinned !== 'p' || behind === 'k';
const CENTRE: Square[] = ['d4', 'e4', 'd5', 'e5'];
const reach = (g: Chess, s: Square) => g.moves({ square: s }).length;

/** Whether the side to move can mate at once. */
const matesNow = (g: Chess) => g.moves().some(san => san.endsWith('#'));
/** Whether the side that is not to move threatens mate in one. In check there is no such question. */
const threatensMate = (g: Chess) => !g.inCheck() && !g.isGameOver() && matesNow(flip(g.fen()));

/** What a move does, the most telling first. The quiet ones at the end are true of the move, not proof that it is best. */
function deeds(x: FactInput, m: Move, g: Chess): Reason[] {
  const out: Reason[] = [];
  const add = (id: string, vars: Vars = {}) => { out.push({ id, vars }); };
  const me = m.color, g0 = load(x.fen);
  const ph = phase(x.fen, x.ply ?? 0), top = x.before[0], piece = m.promotion ?? m.piece;
  const good = goodFacts(x), had = (id: FactId) => good.find(f => f.id === id);
  const from = (id: FactId) => { const f = had(id); if (f) add(id, f.vars); };
  from('givesMate');
  if (!g.isCheckmate() && top?.mate != null && top.mate > 0 && top.pv[0] === x.move) add('matesSoon', { n: top.mate });
  from('winsMaterial');
  if (threatensMate(g0) && !matesNow(g)) add('stopsMate');
  from('makesFork');
  if (threatensMate(g) && !matesNow(g)) add('threatensMate');
  from('stopsThreat');
  if (m.san.startsWith('O-O')) add('castles');
  const pin = pinBy(g, m.to);
  if (pin && realPin(g.get(pin[0])!.type, g.get(pin[1])!.type)) add('pins', { pinned: g.get(pin[0])!.type, behind: g.get(pin[1])!.type });
  if (m.captured && x.prev && play(load(x.prev.fen), x.prev.move)?.captured && x.prev.move.slice(2, 4) === m.to) add('takesBack', { sq: m.to });
  const target = forkTargets(g, m.to).filter(s => g.get(s)!.type !== 'k').sort((a, b) => VALUE[g.get(b)!.type] - VALUE[g.get(a)!.type])[0];
  if (target) add('attacks', { target: g.get(target)!.type, sq: target });
  if (m.captured) add('takes', { target: m.captured, sq: m.isEnPassant() ? m.to[0]! + m.from[1]! : m.to });
  const pawnOn = (file: string) => pieces(g, me).some(p => p.type === 'p' && p.sq[0] === file);
  if (m.piece === 'r' && m.from[0] !== m.to[0] && !pawnOn(m.to[0]!) && pawnOn(m.from[0]!)) add('openFile');
  if (ph === 'endgame' && m.piece === 'k' && centreDist(m.to) < centreDist(m.from)) add('kingActive');
  if (m.piece === 'p' && !m.promotion && ph !== 'opening' && isPassed(g, m.to)) add('pushesPassed');
  if (ph !== 'endgame' && (m.piece === 'n' || m.piece === 'b') && START[me + m.piece]!.includes(m.from)) add('develops');
  if (ph === 'opening' && m.piece === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(m.to)) add('centre');
  if (g.inCheck() && !g.isCheckmate()) add('check');
  if (g0.inCheck()) add('leavesCheck');
  // A piece that nothing guarded and that this one now does.
  const helped = pieces(g, me).filter(p => p.sq !== m.to && p.type !== 'k' && g.attackers(p.sq, me).includes(m.to) && !guarded(g0, me, p.sq) && g0.get(p.sq))
    .sort((a, b) => VALUE[b.type] - VALUE[a.type])[0];
  if (helped) add('defends', { target: helped.type, sq: helped.sq });
  // Room: with the same side to move before and after. Not while in check, when nearly nothing can move.
  if (!g0.inCheck() && !g.isGameOver() && !g.inCheck()) {
    const now = flip(g.fen());
    const freed = pieces(g, me).filter(p => 'brq'.includes(p.type) && p.sq !== m.to && g0.get(p.sq) && reach(now, p.sq) >= reach(g0, p.sq) + 2)
      .sort((a, b) => reach(now, b.sq) - reach(g0, b.sq) - (reach(now, a.sq) - reach(g0, a.sq)))[0];
    if (freed) add('opens', { target: freed.type });
    if (m.piece !== 'p' && m.piece !== 'k' && reach(now, m.to) > reach(g0, m.from)) add('freer', { piece });
  }
  if (ph !== 'endgame') {
    const eyed = CENTRE.find(c => c !== m.to && c !== m.from && g.attackers(c, me).includes(m.to) && !g0.attackers(c, me).includes(m.from));
    if (eyed) add('watches', { sq: eyed });
    if (m.piece === 'p' && Number(m.to[1]) * (me === 'w' ? 1 : -1) >= (me === 'w' ? 4 : -5)) add('space');
  }
  if (!g.isGameOver() && !g.moves({ verbose: true }).some(winsBy)) add('safe');
  if (top?.pv[0] === x.move) add('best');
  return out;
}

/** Facts whose point is the better move, so the line to show is the better one. */
const MISSED = ['missesMate', 'missesFork', 'missesPin', 'missesCapture', 'missesWin', 'openFileForRook', 'passedPawn', 'losesOpposition', 'givesUpCentre', 'kingInactiveInEndgame'];
/** Reasons worth more than a piece: a mate, or a draw by stalemate. */
const FIRST: string[] = ['allowsMate', 'backRankWeak', 'missesMate', 'stalemateRisk'] satisfies FactId[];
/** Facts about losing a piece, with the name of the piece in their vars. */
const LOSES: Record<string, string> = { hangs: 'piece', losesExchange: 'piece', breaksPin: 'target', losesSoon: 'piece' };

/** What the move did wrong: the weightiest computed reason, or null. */
function fault(x: FactInput, best: Move | null, me: Color): Reason | null {
  const found = facts(x).filter(f => !['threat', 'bestMove', 'worstPiece'].includes(f.id) && (f.id !== 'missesPin' || realPin(f.vars.pinned, f.vars.behind)));
  const first = found.find(f => FIRST.includes(f.id));
  if (first) return first;
  const mine = balance(x.fen, [x.move, ...(x.after?.[0]?.pv ?? [])], me);
  const theirs = best && x.before[0] ? balance(x.fen, x.before[0].pv, me) : null;
  const main = found[0], key = main && LOSES[main.id], lost = key ? VALUE[main.vars[key] as PieceSymbol] : 0;
  // Only where the better line really comes out ahead of what was played.
  const more = theirs ? theirs.net - mine.net : 0;
  if (best && theirs && more >= 1 && winsBy(best) && theirs.net > 0 && VALUE[best.captured!] > lost)
    return { id: 'missesCapture', vars: { piece: best.captured!, sq: best.isEnPassant() ? best.to[0]! + best.from[1]! : best.to } };
  // A pawn is rarely the whole story: the same reply may fork, or a bigger piece may go a little later.
  if (main && key) {
    const fork = lost === 1 && found.find(f => f.id === 'allowsFork');
    if (fork) return fork;
    if (more >= 1 && mine.net <= -2 && mine.lost[0] && VALUE[mine.lost[0]] > lost) return { id: 'losesSoon', vars: { piece: mine.lost[0] } };
  }
  if (main && (key || ['allowsFork', 'missesFork'].includes(main.id))) return main;
  if (more >= 1 && mine.net <= -1 && mine.lost[0]) return { id: 'losesSoon', vars: { piece: mine.lost[0] } };
  if (theirs && more >= 1 && theirs.net >= 1 && theirs.won[0] && x.before[0]!.pv.length >= 3) return { id: 'missesWin', vars: { piece: theirs.won[0] } };
  return main ?? null;
}

/** What a reply does that is worth naming before the move's own drawbacks, and what it does when there are none. */
const LOUD = ['givesMate', 'matesSoon', 'winsMaterial', 'makesFork', 'threatensMate', 'pins', 'attacks'];

/** With no weighty reason: what the strongest reply does, or what the move itself gave up. Null only without a reply. */
function quietFault(x: FactInput, m: Move): Reason | null {
  const reply = x.after?.[0]?.pv[0], g = load(m.after), r = reply ? play(g, reply) : null;
  const does = r ? deeds({ fen: m.after, move: r.lan, before: x.after!, after: null, ply: (x.ply ?? 0) + 1, prev: { fen: x.fen, move: x.move } }, r, g)
    .filter(d => d.id !== 'safe' && d.id !== 'best') : [];
  const loud = does.find(d => LOUD.includes(d.id)), own = quiet(m, phase(x.fen, x.ply ?? 0) === 'endgame')[0];
  if (!loud && own) return own;
  const d = loud ?? does[0] ?? (r && { id: 'plain', vars: {} });
  return d && r ? { id: 'reply.' + d.id, vars: { ...d.vars, san: r.san } } : null;
}

const one = (s: string): string => s.match(/^.*?[.?!।](?=\s|$)/)?.[0] ?? s;

function faultText(w: Reason, lang: Lang, own: boolean): string {
  const v = words(w.vars, lang);
  if (w.id.startsWith('reply.')) return t(lang, 'review.' + w.id, { ...v, move: spokenMove(String(w.vars.san), lang) });
  if (raw(lang, 'review.quiet.' + w.id)) return t(lang, 'review.quiet.' + w.id, v);
  if (raw(lang, 'review.missed.' + w.id)) return t(lang, `review.${own ? 'missed' : 'missedSide'}.${w.id}`, v);
  // The advice after the first sentence belongs to the game; here the better move takes its place.
  return own ? one(t(lang, `facts.${w.id}.say`, v)) : t(lang, `review.side.${w.id}`, v);
}

/** The better move, with what it would have done. */
function betterText(x: FactInput, best: Move, g: Chess, wrong: Reason | null, me: Color, lang: Lang): string {
  const v = { move: spokenMove(best.san, lang) };
  const say = (r: Reason) => t(lang, 'review.would.' + r.id, { ...words(r.vars, lang), ...v });
  const key = wrong && LOSES[wrong.id], piece = key ? (wrong.vars[key] as PieceSymbol) : null;
  // The first sentence was already about this move.
  if (wrong && MISSED.includes(wrong.id)) return say({ id: 'plain', vars: {} });
  const top = x.before[0]!, line = top.pv;
  if (wrong && ['allowsMate', 'backRankWeak'].includes(wrong.id) && top.mate == null) return say({ id: 'stopsMate', vars: {} });
  if (piece && line.length > 1 && balance(x.fen, line, me).net >= 0 && !balance(x.fen, line, me).lost.includes(piece)) return say({ id: 'keeps', vars: { piece } });
  const does = deeds({ ...x, move: best.lan }, best, g).find(r => r.id !== 'safe' && r.id !== 'best');
  return say(does ?? { id: 'plain', vars: {} });
}

/** The line shown for a mistake: until the point is on the board, and not beyond it. */
function aheadOf(x: FactInput, wrong: Reason | null, best: Move | null): Ahead | null {
  // A quiet drawback has nothing to show on the board after the move; the better line says more.
  const better = !wrong || MISSED.includes(wrong.id) || raw('en', 'review.quiet.' + wrong.id) != null;
  const reply = x.after?.[0], top = x.before[0];
  const src = better ? top : reply;
  if (better ? !best : !reply) return null;
  const all = better ? src!.pv : [x.move, ...src!.pv];
  const g = load(x.fen), moves: string[] = [];
  let point = 0;
  for (const u of all.slice(0, AHEAD)) {
    const m = play(g, u);
    if (!m) break;
    moves.push(u);
    if (m.captured || g.isCheckmate()) point = moves.length;
  }
  // At least three half-moves; then up to the last capture or the mate.
  const n = Math.max(3, point);
  return moves.length > 1 || g.isGameOver() ? { fen: x.fen, moves: moves.slice(0, n), bad: !better } : null;
}

/**
 * Why the move at `ply` got its mark: at most two sentences; none until it is analysed.
 * `attempt` asks about the child's taken-back first try there, when there was one.
 */
export function tell(r: GameRecord, rv: Review, ply: number, lang: Lang, attempt = false): Told {
  const move = rv.moves[ply];
  const tried = move && attempt ? attemptsOf(r, rv.moves.length).get(ply) : undefined;
  const mark = !move ? null : tried ? move.attempt!.mark : move.mark;
  if (!move || mark === null) return { lines: [], ahead: null };
  // A move with a mark has lines before it.
  const before: Line[] = r.evals![ply]!, after = (tried ? tried.after : r.evals![ply + 1]) ?? null;
  const last = rv.moves[ply - 1], prev = last && { fen: rv.fens[ply - 1]!, move: last.uci };
  const x: FactInput = { fen: rv.fens[ply]!, move: tried?.uci ?? move.uci, before, after, ply, prev };

  if (PRAISED.includes(mark)) {
    const g = load(x.fen), m = play(g, x.move), did = m && deeds(x, m, g)[0];
    if (!did) return { lines: [t(lang, 'review.goodMove')], ahead: null };
    const v = words(did.vars, lang);
    return { lines: [raw(lang, `facts.${did.id}.say`) ? one(t(lang, `facts.${did.id}.say`, v)) : t(lang, 'review.did.' + did.id, v)], ahead: null };
  }

  const g = load(x.fen), bestU = move.best?.uci, best = bestU && bestU !== x.move ? play(g, bestU) : null;
  const clear = fault(x, best, move.color), m = clear ? null : play(load(x.fen), x.move);
  const wrong = clear ?? (m && quietFault(x, m));
  // The coach's own wordings say "I" and "you": only for the child's move against the coach.
  const own = move.color === r.side && r.opp !== 'ladder';
  const lines = [wrong ? faultText(wrong, lang, own) : t(lang, 'review.noReason')];
  if (best) lines.push(betterText(x, best, g, wrong, move.color, lang));
  return { lines, ahead: aheadOf(x, wrong, best) };
}
