import { describe, expect, it } from 'vitest';
import { Counter, gameLevel, PgnReader, sanList, timeBase } from './explorer-count.ts';

describe('reading Lichess PGN for the opening explorer', () => {
  it('base time in seconds, null for correspondence or nonsense', () => {
    expect(timeBase('180+0')).toBe(180);
    expect(timeBase('600+5')).toBe(600);
    expect(timeBase('60+0')).toBe(60);
    expect(timeBase('-')).toBeNull();
    expect(timeBase('')).toBeNull();
  });

  it('a game counts for the level of the average rating, and only at 3 minutes or more', () => {
    const h = (w: string, b: string, tc = '300+0') => ({ WhiteElo: w, BlackElo: b, TimeControl: tc });
    expect(gameLevel(h('1200', '1300'))).toBe('beginner');
    expect(gameLevel(h('1350', '1449'))).toBe('beginner'); // average 1399.5
    expect(gameLevel(h('1400', '1400'))).toBe('club');
    expect(gameLevel(h('1799', '1799'))).toBe('club');
    expect(gameLevel(h('1800', '1800'))).toBe('strong');
    expect(gameLevel(h('2500', '2600', '900+10'))).toBe('strong');
    expect(gameLevel(h('1500', '1500', '60+0'))).toBeNull(); // bullet
    expect(gameLevel(h('1500', '1500', '120+1'))).toBeNull(); // bullet
    expect(gameLevel(h('1500', '1500', '-'))).toBeNull(); // correspondence
    expect(gameLevel(h('?', '1500'))).toBeNull();
  });

  it('the moves without numbers, clocks, comments, marks or the result, up to the limit', () => {
    const t = '1. e4 { [%clk 0:03:00] } 1... e5 { [%eval 0.2] } 2. Nf3?! Nc6 3. Bb5!? a6 $6 4. Ba4 Nf6 1-0';
    expect(sanList(t, 16)).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6']);
    expect(sanList(t, 3)).toEqual(['e4', 'e5', 'Nf3']);
    expect(sanList('1. d4 d5 2. c4 dxc4 3. e4 b5 4. a4 c6 5. axb5 cxb5 6. Qf3 O-O-O+ 0-1', 16)).toContain('O-O-O+');
    expect(sanList('0-1', 16)).toEqual([]);
    expect(sanList('1. e8=Q# 1-0', 16)).toEqual(['e8=Q#']);
  });

  it('the reader hands back each game with its headers and moves', () => {
    const r = new PgnReader();
    const lines = [
      '[Event "Rated Blitz game"]', '[WhiteElo "1500"]', '[BlackElo "1600"]', '[TimeControl "300+0"]', '',
      '1. e4 e5 2. Nf3 1-0', '',
      '[Event "Rated Bullet game"]', '[WhiteElo "2000"]', '[BlackElo "2000"]', '[TimeControl "60+0"]', '',
      '1. d4 d5 0-1', '',
    ];
    const got = lines.flatMap(l => { const g = r.push(l); return g ? [g] : []; });
    expect(got).toHaveLength(2);
    expect(got[0]!.headers.WhiteElo).toBe('1500');
    expect(got[0]!.moves).toBe('1. e4 e5 2. Nf3 1-0');
    expect(got[1]!.headers.TimeControl).toBe('60+0');
  });
});

describe('counting move trees', () => {
  it('counts every prefix, keeps nodes with enough games and at most `top` replies, most played first', () => {
    const c = new Counter(1000);
    for (let i = 0; i < 6; i++) c.add(['e4', 'e5', 'Nf3']);
    for (let i = 0; i < 3; i++) c.add(['e4', 'c5']);
    c.add(['e4', 'e6']);
    for (let i = 0; i < 4; i++) c.add(['d4', 'd5']);
    const t = c.tree(3, 8);
    expect(t[0]).toBe(14);
    expect(Object.keys(t[1]!)).toEqual(['e4', 'd4']);
    const e4 = t[1]!.e4!;
    expect(e4[0]).toBe(10);
    // e6 was played once: under the minimum of 3, so it is left out.
    expect(Object.keys(e4[1]!)).toEqual(['e5', 'c5']);
    expect(e4[1]!.e5![1]!.Nf3![0]).toBe(6);
    // A leaf has no children object.
    expect(e4[1]!.c5![1]).toBeUndefined();
    expect(Object.keys(c.tree(3, 1)[1]!.e4![1]!)).toEqual(['e5']);
  });

  it('lossy pruning drops rare lines between buckets but keeps the common ones exact enough', () => {
    const c = new Counter(10);
    for (let i = 0; i < 100; i++) c.add(i % 2 ? ['e4', 'e5'] : ['d4', 'd5', `rare${i}`]);
    const t = c.tree(20, 8);
    expect(t[1]!.e4![0]).toBe(50);
    expect(t[1]!.d4![1]!.d5![0]).toBe(50);
    // Each rare move was seen once: gone.
    expect(t[1]!.d4![1]!.d5![1]).toBeUndefined();
    expect(c.size()).toBeLessThan(30);
  });
});
