// Builds the "matte" piece set: art/pieces/matte/*.svg and the [data-set=matte] block in src/ui/pieces.css.
// Run: node scripts/pieces/build-matte.mjs
//
// King, queen, bishop: MPChess by Maxime Chupin, GPLv3+ (scripts/pieces/src/mpchess, from lichess-org/lila).
// Knight head: Cburnett by Colin M.L. Burnett, GPLv2+ (scripts/pieces/src/cburnett, from lichess-org/lila).
// Pawn, rook, the shared base and the matte treatment: drawn for this app, GPLv3+ like the rest of the client.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const read = (set, k) => readFileSync(join(here, 'src', set, k + '.svg'), 'utf8');
const KEYS = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];

// Every piece lives in a 10 x 10 box, centred on x = 5, standing on y = 8.703.
const OUTLINE = 0.3, BASELINE = 8.703, CX = 5;
const COLOURS = {
  w: { top: '#ffffff', bottom: '#eeeeea', shade: '#d7d7d1', line: '#7e7e78', detail: '#6a6a65' },
  b: { top: '#5c5c5c', bottom: '#3c3c3c', shade: '#2c2c2c', line: '#1f1f1f', detail: '#a3a3a0' },
};
// The base all pieces but the pawn stand on (the MPChess rook base, in box units).
const BASE = 'M6.791 7.208c1.157 0 1.208.858 1.208 1.495H1.988c0-.65.049-1.495 1.207-1.495z';

/** Fill with a soft top-to-bottom gradient, shade the right half, outline everything, and add a contact shadow. */
function dress(side, body, details = '', shadowRx = 2.95) {
  const c = COLOURS[side];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">
<defs>
<linearGradient id="g" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="${c.top}"/><stop offset="1" stop-color="${c.bottom}"/></linearGradient>
<clipPath id="r"><rect x="5.55" y="0" width="5" height="10"/></clipPath>
<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".25"/></filter>
<g id="p">${body}</g>
</defs>
<ellipse cx="${CX}" cy="${(BASELINE + 0.12).toFixed(3)}" rx="${shadowRx.toFixed(3)}" ry=".4" fill="#000" opacity=".22" filter="url(#blur)"/>
<use href="#p" fill="url(#g)" stroke="none"/>
<use href="#p" fill="${c.shade}" stroke="none" clip-path="url(#r)" opacity=".5"/>
<use href="#p" fill="none" stroke="${c.line}" stroke-width="${OUTLINE}" stroke-linejoin="round"/>
${details}</svg>
`;
}
const paths = ds => ds.map(d => `<path stroke-width="${OUTLINE}" d="${d}"/>`).join('');

// King, queen, bishop from MPChess, resized to one height ladder around the baseline.
// Heights measured from the source geometry, outline not included.
const MP_HEIGHT = { wK: 7.557, wQ: 7.678, wB: 7.23, bK: 7.736, bQ: 7.677, bB: 7.229 };
const LADDER = { K: 7.75, Q: 7.55, B: 7.3 };
function fromMpchess(key) {
  const s = LADDER[key[1]] / MP_HEIGHT[key];
  const svg = read('mpchess', key).replace(/fill:#[0-9a-f]{3,6};?/gi, '').replace(/stroke:(#[0-9a-f]{3,6}|none);?/gi, '')
    .replace(/stroke-width:[0-9.]+;?/g, '');
  // Each path gets the width that comes out as OUTLINE after its own transform and the ladder scale.
  const ps = svg.match(/<path[^>]*\/>/g).map(p => {
    const local = /scale\(\.26458\)/.test(p) ? 0.26458 : 1;
    return p.replace('<path', `<path stroke-width="${(OUTLINE / (local * s)).toFixed(4)}"`);
  }).join('');
  const body = `<g transform="translate(${CX} ${BASELINE}) scale(${s.toFixed(4)}) translate(${-CX} ${-BASELINE})">${ps}</g>`;
  return dress(key[0], body, '', 2.95 * s);
}

const ROOK = paths([
  'M2.45 3.95V2.17q0-.22.22-.22h.76q.22 0 .22.22V3.02H4.4V2.17q0-.22.22-.22h.76q.22 0 .22.22V3.02H6.35V2.17q0-.22.22-.22h.76q.22 0 .22.22V3.95z',
  'M3.1 3.95L2.85 6.62H7.15L6.9 3.95z',
  'M2.55 6.62H7.45q.22 0 .22.22v.15q0 .22-.22.22H2.55q-.22 0-.22-.22v-.15q0-.22.22-.22z',
  BASE]);

const PAWN = paths([
  'M5 2.72a1.07 1.07 0 1 1 0 2.14a1.07 1.07 0 1 1 0-2.14z',
  'M4.32 5.42C4.32 6.35 3.6 6.8 3.3 7.3H6.7C6.4 6.8 5.68 6.35 5.68 5.42z',
  'M3.95 4.86H6.05q.27 0 .27.27v.02q0 .27-.27.27H3.95q-.27 0-.27-.27v-.02q0-.27.27-.27z',
  'M6.25 7.3c.75 0 .9.75.9 1.403H2.85c0-.65.15-1.403.9-1.403z']);

// Knight: the Cburnett head (45 x 45 source box) scaled onto the shared base.
const HEAD = { scale: 0.188, bottom: 39, centre: 26.2 };
function knight(side) {
  const src = read('cburnett', side + 'N');
  const ps = [...src.matchAll(/<path([^>]*) d="([^"]+)"/g)].map(m => ({ attrs: m[1], d: m[2] }));
  const tx = CX - HEAD.centre * HEAD.scale, ty = 7.32 - HEAD.bottom * HEAD.scale;
  const T = `translate(${tx.toFixed(3)} ${ty.toFixed(3)}) scale(${HEAD.scale})`;
  const c = COLOURS[side];
  // The first two paths are the horse; the rest are the eye, nostril and mane marks.
  const horse = ps.slice(0, 2).map(p => `<path d="${p.d}" transform="${T}" stroke-width="${(OUTLINE / HEAD.scale).toFixed(3)}"/>`).join('');
  const marks = ps.slice(2).map(p => /stroke="none"/.test(p.attrs)
    ? `<path d="${p.d}" transform="${T}" fill="${c.detail}" stroke="none"/>`
    : `<path d="${p.d}" transform="${T}" fill="${c.detail}" stroke="${c.detail}" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  return dress(side, horse + `<path stroke-width="${OUTLINE}" d="${BASE}"/>`, marks);
}

const out = {};
for (const k of KEYS) {
  const [side, t] = k;
  out[k] = t === 'R' ? dress(side, ROOK) : t === 'P' ? dress(side, PAWN, '', 2.15) : t === 'N' ? knight(side) : fromMpchess(k);
}

const artDir = join(root, 'art', 'pieces', 'matte');
mkdirSync(artDir, { recursive: true });
for (const k of KEYS) writeFileSync(join(artDir, k + '.svg'), out[k]);

// Replace (or add) the matte block in pieces.css, keeping the variable names the board uses (--wk ... --bp).
const cssPath = join(root, 'src', 'ui', 'pieces.css');
const block = `/* matte:start (built by scripts/pieces/build-matte.mjs; MPChess GPLv3+, Cburnett knight GPLv2+) */\n[data-set=matte]{\n${
  KEYS.map(k => `--${k.toLowerCase()}:url("data:image/svg+xml;base64,${Buffer.from(out[k]).toString('base64')}");`).join('\n')}\n}\n/* matte:end */`;
const css = readFileSync(cssPath, 'utf8');
const next = /\/\* matte:start[\s\S]*?\/\* matte:end \*\//.test(css)
  ? css.replace(/\/\* matte:start[\s\S]*?\/\* matte:end \*\//, block)
  : css.trimEnd() + '\n' + block + '\n';
writeFileSync(cssPath, next);
console.log('matte: wrote 12 SVGs and the CSS block');
