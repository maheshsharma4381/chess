// Fails if any production dependency has a licence that is not on the allowed list (PRD 4, PRD 13 "Safety").
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const ALLOWED = new Set(['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'Apache-2.0', 'OFL-1.1', 'CC0-1.0', 'GPL-3.0', 'GPL-3.0-or-later', 'GPL-3.0-only', 'MIT OR Apache-2.0', '(MIT OR Apache-2.0)', 'Unlicense']);
const tree = JSON.parse(execSync('npm ls --omit=dev --all --json', { encoding: 'utf8', maxBuffer: 1 << 26 }));
const seen = new Map();
(function walk(deps) {
  for (const [name, d] of Object.entries(deps || {})) {
    if (seen.has(name) || !d.version) continue; // no version: an optional peer that is not installed, so nothing ships
    let licence = 'UNKNOWN';
    try { const p = JSON.parse(readFileSync(join('node_modules', name, 'package.json'), 'utf8')); licence = typeof p.license === 'string' ? p.license : p.license?.type || 'UNKNOWN'; } catch {}
    seen.set(name, licence); walk(d.dependencies);
  }
})(tree.dependencies);
const bad = [...seen].filter(([, l]) => !ALLOWED.has(l) || /NC/.test(l));
for (const [n, l] of [...seen].sort()) console.log(`${bad.some(b => b[0] === n) ? 'BAD ' : 'ok  '} ${n}: ${l}`);
if (bad.length) { console.error(`\n${bad.length} dependency licence(s) not allowed. See PRD section 4.`); process.exit(1); }
console.log(`\nAll ${seen.size} production dependencies have allowed licences.`);
