// How hard a Lichess puzzle each coach strength solves (spec 2026-12-30 coach ladder): the only scale here that comes from people.
// It measures tactics only, and Lichess puzzle ratings are not tournament ratings: a second opinion beside measure-coaches.ts, not the final number.
//   node scripts/coach-puzzles.ts <puzzles per coach> depth:stray ...
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { nodeEngine } from '../src/engine/node.ts';
import { uciMove } from '../src/core/judge.ts';
import { coachMove, linesFor } from '../src/core/ladder.ts';
import { THEMES } from '../src/content/puzzles.ts';

type Row = [string, string, string, number];
const [count = '200', ...specs] = process.argv.slice(2);
const all = THEMES.flatMap(t => JSON.parse(readFileSync(new URL(`../public/puzzles/${t}.json`, import.meta.url), 'utf8')) as Row[]).sort((a, b) => a[3] - b[3]);
// The same puzzles for every coach, evenly over the ratings.
const set = Array.from({ length: Number(count) }, (_, i) => all[Math.floor((i + 0.5) * all.length / Number(count))]!);

const lines = await Promise.all(specs.map(async spec => {
  const [depth, stray] = spec.split(':').map(Number) as [number, number], s = { depth, stray }, e = nodeEngine();
  const got: boolean[] = [];
  for (const [, fen, moves] of set) {
    const g = new Chess(fen), ms = moves.split(' ');
    let ok = true;
    for (let i = 0; i < ms.length && ok; i++) {
      if (i % 2) ok = coachMove(await e.analyse(g.fen(), { lines: linesFor(s), depth }), s) === ms[i];
      if (ok) g.move(uciMove(ms[i]!));
    }
    got.push(ok);
  }
  e.quit();
  const solved = got.filter(Boolean).length;
  let lo = -500, hi = 3500; // the rating at which this many would be solved
  while (hi - lo > 1) { const r = (lo + hi) / 2; if (set.reduce((a, p) => a + 1 / (1 + 10 ** ((p[3] - r) / 400)), 0) < solved) lo = r; else hi = r; }
  return `${spec.padEnd(10)} solved ${String(solved).padStart(4)}/${set.length}   puzzle rating ${Math.round(lo)}`;
}));
console.log(`puzzles rated ${set[0]![3]} to ${set.at(-1)![3]}`);
console.log(lines.join('\n'));
