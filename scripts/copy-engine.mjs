// Copies the single-threaded Stockfish 19 lite build (GPLv3) into public/engine/ so the web app can load it in a Worker.
// Single-threaded needs no special server headers (PRD 7).
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
const from = 'node_modules/stockfish/bin/', to = 'public/engine/';
if (!existsSync(from)) { console.log('copy-engine: stockfish package not installed, skipped'); process.exit(0); }
mkdirSync(to, { recursive: true });
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) copyFileSync(from + f, to + f);
console.log('copy-engine: Stockfish copied to public/engine/');
