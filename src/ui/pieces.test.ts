import { describe, test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const css = readFileSync(fileURLToPath(new URL('./pieces.css', import.meta.url)), 'utf8');
const more = readFileSync(fileURLToPath(new URL('./pieces-more.css', import.meta.url)), 'utf8');
const SETS = ['matte', 'chessnut', 'fantasy', 'celtic', 'spatial', 'rhosgfx', 'cburnett'];
const PIECES = ['wk', 'wq', 'wr', 'wb', 'wn', 'wp', 'bk', 'bq', 'br', 'bb', 'bn', 'bp'];

describe('piece sets', () => {
  test.each(SETS)('%s has all twelve pieces as SVG', set => {
    const block = (set === 'matte' ? css : more).split(`[data-set=${set}]{`)[1]?.split('}')[0] ?? '';
    for (const p of PIECES) expect(block, `${set} ${p}`).toMatch(new RegExp(`--${p}:url\\("data:image/svg\\+xml;base64,`));
  });

  test('matte pieces decode to SVG with the matte look', () => {
    const block = css.split('[data-set=matte]{')[1]?.split('}')[0] ?? '';
    const b64 = block.match(/--wn:url\("data:image\/svg\+xml;base64,([^"]+)"/)?.[1] ?? '';
    const svg = Buffer.from(b64, 'base64').toString();
    expect(svg).toContain('viewBox="0 0 10 10"');
    expect(svg).toContain('clip-path="url(#r)"');
  });

  test('the first screen carries only the matte set and the shared rules; the other sets wait in pieces-more.css', () => {
    expect(css).toContain('[data-set=matte]{');
    expect(css).toContain('.wk{background-image:var(--wk)}');
    expect(more).not.toContain('[data-set=matte]{');
    for (const set of SETS.filter(x => x !== 'matte')) {
      expect(css, set).not.toContain(`[data-set=${set}]{`);
      expect(more, set).toContain(`[data-set=${set}]{`);
    }
  });
});
