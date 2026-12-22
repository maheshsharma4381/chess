// Builds src/content/openings.json from lichess-org/chess-openings (CC0 1.0), PRD 10.3.
// Run: node scripts/build-openings.ts   (downloads a.tsv … e.tsv into scripts/.cache once)
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';

const CACHE = new URL('./.cache/', import.meta.url);
const OUT = new URL('../src/content/openings.json', import.meta.url);
const BASE = 'https://raw.githubusercontent.com/lichess-org/chess-openings/master/';

mkdirSync(CACHE, { recursive: true });
const rows: [string, string, string][] = [];
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const file = new URL(f + '.tsv', CACHE);
  if (!existsSync(file)) {
    const r = await fetch(BASE + f + '.tsv');
    if (!r.ok) throw new Error(`download ${f}.tsv failed: ${r.status}`);
    writeFileSync(file, await r.text());
  }
  const lines = readFileSync(file, 'utf8').trim().split('\n').slice(1);
  for (const l of lines) {
    const [eco, name, pgn] = l.split('\t');
    if (!eco || !name || !pgn) continue;
    const g = new Chess();
    g.loadPgn(pgn);
    rows.push([eco, name, g.history().join(' ')]);
  }
}
rows.sort((a, b) => a[0].localeCompare(b[0]) || a[2].split(' ').length - b[2].split(' ').length);

const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ');
const byEpd: Record<string, number> = {};
rows.forEach(([, , moves], i) => {
  const g = new Chess();
  for (const m of moves.split(' ')) g.move(m);
  const k = epd(g.fen());
  // When several names share a position, keep the one reached with the fewest moves.
  const old = byEpd[k];
  if (old == null || rows[old]![2].split(' ').length > moves.split(' ').length) byEpd[k] = i;
});
writeFileSync(OUT, JSON.stringify({ list: rows, byEpd }));
console.log(`openings: ${rows.length} lines, ${Object.keys(byEpd).length} positions`);
