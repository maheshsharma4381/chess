// Builds src/content/explorer/{beginner,club,strong}.json from the Lichess open database (CC0), spec 2026-12-29 opening explorer.
// Run: node --max-old-space-size=2048 scripts/build-explorer.ts [month] [games]
// It streams the month's file, reads only the first `games` games (default 6,000,000) and stops: nothing else is saved.
import { writeFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { createZstdDecompress } from 'node:zlib';
import { createInterface } from 'node:readline';
import { Counter, gameLevel, PgnReader, sanList } from './explorer-count.ts';
import { LEVELS, type Level } from '../src/content/explorer.ts';

const MONTH = process.argv[2] ?? '2026-11';
const GAMES = Number(process.argv[3] ?? 6_000_000);
const PLIES = 16, TOP = 8, WIDTH = 100_000, MAX_BYTES = 1_000_000;
const URL_ = `https://database.lichess.org/standard/lichess_db_standard_rated_${MONTH}.pgn.zst`;

const counters = Object.fromEntries(LEVELS.map(l => [l, new Counter(WIDTH)])) as Record<Level, Counter>;
const used: Record<Level, number> = { beginner: 0, club: 0, strong: 0 };
const stop = new AbortController();
const res = await fetch(URL_, { signal: stop.signal });
if (!res.ok || !res.body) throw new Error(`download failed: ${res.status}`);

const lines = createInterface({ input: Readable.fromWeb(res.body as never).pipe(createZstdDecompress()), crlfDelay: Infinity });
const reader = new PgnReader();
let read = 0;
const t0 = Date.now();
try {
  for await (const line of lines) {
    const g = reader.push(line);
    if (!g) continue;
    read++;
    const lv = gameLevel(g.headers);
    if (lv) { counters[lv].add(sanList(g.moves, PLIES)); used[lv]++; }
    if (read % 250_000 === 0) {
      const mb = Math.round(process.memoryUsage().heapUsed / 1e6);
      console.log(`${read.toLocaleString('en')} read · ${JSON.stringify(used)} · heap ${mb} MB · ${Math.round((Date.now() - t0) / 1000)} s`);
    }
    if (read >= GAMES) break;
  }
} finally {
  lines.close();
  stop.abort();
}

for (const lv of LEVELS) {
  // The smallest minimum that keeps the file near MAX_BYTES: as much of the tree as the app can carry.
  let min = 30, json = '';
  for (;;) {
    json = JSON.stringify(counters[lv].tree(min, TOP));
    if (json.length <= MAX_BYTES) break;
    min = Math.ceil(min * 1.3);
  }
  writeFileSync(new URL(`../src/content/explorer/${lv}.json`, import.meta.url), json);
  console.log(`${lv}: ${used[lv].toLocaleString('en')} games, minimum ${min} games a line, ${(json.length / 1e6).toFixed(2)} MB`);
}
console.log(`source: lichess_db_standard_rated_${MONTH}.pgn.zst, first ${read.toLocaleString('en')} games (CC0)`);
process.exit(0);
