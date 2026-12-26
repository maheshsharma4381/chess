// Builds src/content/placement.json, the six positions of the placement test (spec 2026-12-27 coaching room),
// from the puzzle files already in public/puzzles (Lichess, CC0 1.0). Run: node scripts/build-placement.ts
// Each is the puzzle nearest a target rating, cut to its first two moves: the opponent's, then the learner's.
import { readFileSync, writeFileSync } from 'node:fs';

type Row = [string, string, string, number];
const STEPS: [theme: string, target: number][] = [
  ['mateIn1', 700], ['hangingPiece', 900], ['fork', 1100], ['backRankMate', 1250], ['pin', 1400], ['pawnEndgame', 1600]
];

const out = STEPS.map(([theme, target]) => {
  const rows = JSON.parse(readFileSync(new URL(`../public/puzzles/${theme}.json`, import.meta.url), 'utf8')) as Row[];
  const [id, fen, moves, rating] = [...rows].sort((a, b) => Math.abs(a[3] - target) - Math.abs(b[3] - target) || a[0].localeCompare(b[0]))[0]!;
  return [id, fen, moves.split(' ').slice(0, 2), rating, theme];
});
writeFileSync(new URL('../src/content/placement.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(out.map(r => `${r[4]} ${r[3]} ${r[0]}`).join('\n'));
