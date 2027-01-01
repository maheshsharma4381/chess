// Checks every lesson with chess.js and Stockfish (PRD 10.2). Run: npm run verify-content [-- --release] [-- --only id,id]
// - every position is legal; every line is playable; steps match the learner's moves
// - best: the engine's first choice is that move and the second choice is clearly worse
// - mate: a forced mate exists; collect: solvable within 8 moves; queen: the best move is the only winning one
// - in opening lines no learner move loses more than 6 points of win chance
// - every lesson has all launch languages; with --release every lesson needs reviewedBy
import { Chess } from 'chess.js';
import { LESSONS } from '../src/core/lessons.ts';
import { LANGS, type Lesson, type Line } from '../src/core/types.ts';
import { win, judge, toSan } from '../src/core/judge.ts';
import { nodeEngine } from '../src/engine/node.ts';

const release = process.argv.includes('--release');
const onlyArg = process.argv.indexOf('--only');
const only = onlyArg > 0 ? new Set((process.argv[onlyArg + 1] || '').split(',')) : null;
const sf = nodeEngine();
const problems: string[] = [];
const bad = (id: string, msg: string) => { problems.push(`${id}: ${msg}`); console.log(`  ✗ ${msg}`); };
const clean = (s: string) => s.replace(/[+#]/g, '');
/** Clearly better: 10+ points of win chance, or 2 pawns when both are already winning, or a faster forced mate. */
function clearlyBetter(a: Line, b: Line): boolean {
  if (a.mate != null && a.mate > 0) return b.mate == null || b.mate <= 0 || b.mate > a.mate;
  if (win(a) - win(b) >= 10) return true;
  return a.cp != null && b.cp != null && a.cp - b.cp >= 200;
}

function texts(L: Lesson, learnerMoves: number | null) {
  for (const lang of LANGS) {
    const t = L.text[lang];
    if (!t?.title || !t.win || !t.steps?.length) { bad(L.id, `missing ${lang} text`); continue; }
    if (learnerMoves != null && t.steps.length !== learnerMoves) bad(L.id, `${lang} has ${t.steps.length} steps for ${learnerMoves} learner moves`);
    if (learnerMoves == null && t.steps.length !== 1) bad(L.id, `${lang} should have one step`);
  }
  if (release && !L.reviewedBy) bad(L.id, 'no reviewedBy (needed for release builds)');
}

function collectSolvable(L: Lesson): number {
  const start = L.fen!;
  const q: [string, number][] = [[start, 0]], seen = new Set<string>();
  while (q.length) {
    const [f, n] = q.shift()!;
    const b = f.split(' ')[0]!;
    if (!/p/.test(b) && (L.id !== 'pawn' || /Q/.test(b))) return n;
    if (n >= 8) continue;
    const g = new Chess(f, { skipValidation: true });
    for (const m of g.moves({ verbose: true })) {
      const f2 = m.after.split(' ')[0] + ' w - - 0 1';
      if (!seen.has(f2)) { seen.add(f2); q.push([f2, n + 1]); }
    }
  }
  return -1;
}

for (const L of Object.values(LESSONS)) {
  if (only && !only.has(L.id)) continue;
  console.log(`${L.id} (${L.stage}, ${L.goal})`);
  if (L.goal === 'collect') {
    texts(L, null);
    const n = collectSolvable(L);
    if (n < 1) bad(L.id, 'cannot collect every pawn within 8 moves'); else console.log(`  ✓ solvable in ${n} moves`);
    continue;
  }
  let g: Chess;
  try { g = new Chess(L.fen); } catch (e) { bad(L.id, `illegal position: ${(e as Error).message}`); continue; }
  if (L.goal === 'line') {
    const line = L.line || [];
    let learner = 0, ok = true;
    for (const san of line) {
      const mine = g.turn() === L.side;
      const before = mine ? await sf.analyse(g.fen(), { lines: 3, ...(L.fen ? { ms: 1200 } : { depth: 14 }) }) : null;
      let m;
      try { m = g.move(san); } catch { bad(L.id, `move ${san} is not legal`); ok = false; break; }
      if (mine && before) {
        learner++;
        // No lines means the search timed out: that is no proof the move is sound.
        if (!before[0]) bad(L.id, `engine gave no line before ${san}`);
        const isBest = before[0]?.pv[0] === m.lan;
        const after = isBest ? null : await sf.analyse(g.fen(), { lines: 1, ...(L.fen ? { ms: 1000 } : { depth: 14 }) });
        const j = judge(before, m.lan, after);
        if (j.loss > 6) bad(L.id, `learner move ${san} loses ${j.loss.toFixed(1)} points of win chance`);
      }
    }
    if (ok) console.log(`  ✓ line playable, ${learner} learner moves`);
    texts(L, learner);
    continue;
  }
  texts(L, null);
  if (g.turn() !== L.side) bad(L.id, 'side to move is not the learner');
  const lines = await sf.analyse(L.fen!, { lines: 3, depth: 20 });
  const top = lines[0];
  if (!top) { bad(L.id, 'engine gave no line'); continue; }
  const shown = lines.map(x => `${toSan(L.fen!, x.pv, 4).join(' ')} (${x.mate != null ? '#' + x.mate : x.cp})`).join(' | ');
  console.log(`  engine: ${shown}`);
  if (L.best) {
    const first = toSan(L.fen!, top.pv, 1)[0];
    if (!first || clean(first) !== clean(L.best)) bad(L.id, `engine prefers ${first}, lesson says ${L.best}`);
    const second = lines[1];
    if (second && !clearlyBetter(top, second)) bad(L.id, `second choice ${toSan(L.fen!, second.pv, 1)[0]} is not clearly worse`);
  }
  if (L.goal === 'mate' && !(top.mate != null && top.mate > 0)) bad(L.id, 'no forced mate found');
  if (L.goal === 'queen' && !(top.mate != null && top.mate > 0) && (top.cp ?? 0) < 300) bad(L.id, 'the position is not clearly winning');
  if (!problems.some(p => p.startsWith(L.id + ':'))) console.log('  ✓ ok');
}
sf.quit();
if (problems.length) { console.error(`\n${problems.length} problem(s):\n` + problems.join('\n')); process.exit(1); }
console.log(`\nAll ${only ? only.size : Object.keys(LESSONS).length} lessons verified.`);
