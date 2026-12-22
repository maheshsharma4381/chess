import { describe, expect, it } from 'vitest';
import { keep, spread, type Row } from './puzzle-pick.ts';

describe('puzzle picking', () => {
  const cols = (rating: number, rd = 75, pop = 95, plays = 5000) => ['id', 'fen', 'e2e4 e7e5', String(rating), String(rd), String(pop), String(plays), 'fork', 'url', ''];
  it('keeps only popular, settled puzzles between 600 and 1800', () => {
    expect(keep(cols(1200))).toBe(true);
    expect(keep(cols(599))).toBe(false);
    expect(keep(cols(1801))).toBe(false);
    expect(keep(cols(1200, 91))).toBe(false);
    expect(keep(cols(1200, 75, 89))).toBe(false);
    expect(keep(cols(1200, 75, 95, 999))).toBe(false);
  });
  it('spreads over rating bands and sorts by rating', () => {
    const rows: Row[] = [...Array(50)].map((_, i) => [`a${i}`, '', '', 700] as Row).concat([[`b`, '', '', 1500], ['c', '', '', 1700]]);
    const out = spread(rows, 6);
    expect(out.length).toBe(6);
    expect(out.map(r => r[3])).toEqual([700, 700, 700, 700, 1500, 1700]);
  });
});
