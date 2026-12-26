// The coaching-room look (spec 2026-12-27): its tokens, and that every text pair reads at 4.5:1 or more.
import { test, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

function rootVars(text: string): Record<string, string> {
  const block = text.match(/:root\s*\{([^}]*)\}/)?.[1] ?? '';
  return Object.fromEntries([...block.matchAll(/--([\w-]+)\s*:\s*(#[0-9a-fA-F]{6})/g)].map(m => [m[1]!, m[2]!]));
}
const lum = (hex: string) => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

test('every text pair in the coaching-room tokens is at least 4.5:1', () => {
  const v = rootVars(css);
  const pairs: [string, string][] = [['ink', 'paper'], ['ink', 'card'], ['soft', 'paper'], ['soft', 'card'], ['card', 'teal'], ['teal', 'paper'],
    ['amber', 'amber-t'], ['coral', 'coral-t'], ['ink', 'tint'], ['card', 'ink'], ['ink', 'room'], ['soft', 'room']];
  for (const [fg, bg] of pairs) {
    expect(v[fg], fg).toBeDefined(); expect(v[bg], bg).toBeDefined();
    expect(contrast(v[fg]!, v[bg]!), fg + ' on ' + bg).toBeGreaterThanOrEqual(4.5);
  }
});
test('the walnut ground is gone', () => { expect(css).not.toMatch(/#21140d/i); expect(css).toMatch(/color-scheme:\s*light/); });
test('headings use Mukta, not Baloo 2', () => { expect(css).not.toMatch(/Baloo/); });
