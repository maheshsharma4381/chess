// Builds public/puzzles/<theme>.json from the Lichess puzzle database (CC0 1.0), PRD 10.2.
// Download first (not committed, 300 MB):
//   curl -L -o scripts/.cache/lichess_db_puzzle.csv.zst https://database.lichess.org/lichess_db_puzzle.csv.zst
// Then: node scripts/build-puzzles.ts
import { createReadStream, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { createZstdDecompress } from 'node:zlib';
import { createInterface } from 'node:readline';
import { Chess } from 'chess.js';
import { DEEP_MIN, keep, spread, type Row } from './puzzle-pick.ts';

import { DEEP_THEMES, THEMES, type Theme } from '../src/content/puzzles.ts';
const PER_THEME = 660, PER_BUCKET = 34, MAX_BYTES = 100_000;
const SRC = new URL('./.cache/lichess_db_puzzle.csv.zst', import.meta.url);
const OUT = new URL('../public/puzzles/', import.meta.url);

{
  statSync(SRC); // fails with a clear error when the download is missing
  const pool = new Map<string, Row[]>(THEMES.map(t => [t, []]));
  // The first ones of each hundred rating points, so that the strongest players find enough too.
  const filled = new Map<string, number>(), deep = new Set<Theme>(DEEP_THEMES);
  const rl = createInterface({ input: createReadStream(SRC).pipe(createZstdDecompress()), crlfDelay: Infinity });
  let n = 0, kept = 0;
  for await (const line of rl) {
    if (n++ === 0) continue;
    const cols = line.split(',');
    if (!keep(cols)) continue;
    const themes = cols[7]!.split(' ');
    for (const t of THEMES) {
      const list = pool.get(t)!, rating = Number(cols[3]), slot = t + Math.floor(rating / 100), n = filled.get(slot) ?? 0;
      if (!themes.includes(t) || n >= PER_BUCKET || (deep.has(t) && rating < DEEP_MIN)) continue;
      filled.set(slot, n + 1);
      list.push([cols[0]!, cols[1]!, cols[2]!, Number(cols[3])]);
      kept++;
    }
  }
  mkdirSync(OUT, { recursive: true });
  for (const t of THEMES) {
    let rows = spread(pool.get(t)!, PER_THEME).filter(([, fen, moves]) => {
      try { const g = new Chess(fen); for (const m of moves.split(' ')) g.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); return true; } catch { return false; }
    });
    let json = JSON.stringify(rows);
    while (json.length > MAX_BYTES) { rows = spread(rows, Math.floor(rows.length * 0.9)); json = JSON.stringify(rows); }
    writeFileSync(new URL(t + '.json', OUT), json);
    console.log(`${t}: ${rows.length} puzzles, ${(json.length / 1024).toFixed(0)} kB, ratings ${rows[0]?.[3]}–${rows.at(-1)?.[3]}`);
  }
  console.log(`read ${n} rows, kept ${kept}`);
}
