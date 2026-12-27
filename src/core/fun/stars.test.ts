import { describe, expect, test } from 'vitest';
import { HEROES, STAR_LEVELS, heroTargets, starLevel, starNext, starPar, starScore } from './stars.ts';

const colour = (sq: string) => ('abcdefgh'.indexOf(sq[0]!) + Number(sq[1])) % 2;

describe('star hunt moves', () => {
  test('a rook stops before a rock and slides along the open rank', () => {
    const t = heroTargets('r', 'a1', new Set(['a4']));
    expect(t).toEqual(expect.arrayContaining(['a2', 'a3', 'h1']));
    expect(t).not.toContain('a4');
    expect(t).not.toContain('a5');
  });
  test('a knight jumps over rocks but cannot land on one', () => {
    expect(heroTargets('n', 'b1', new Set(['c3'])).sort()).toEqual(['a3', 'd2']);
  });
});

describe('star hunt par and hint', () => {
  test('the knight needs three moves for d2, e4, f6', () => {
    expect(starPar('n', 'b1', ['d2', 'e4', 'f6'], [])).toBe(3);
  });
  test('a bishop cannot reach the other colour', () => {
    expect(starPar('b', 'c1', ['c2'], [])).toBe(Infinity);
  });
  test('the hint names the first square of a shortest route', () => {
    expect(starNext('n', 'd2', ['e4', 'f6'], ['f3'])).toBe('e4');
  });
});

describe('star hunt levels', () => {
  test('every level is solvable and well formed', () => {
    for (const p of HEROES) for (let n = 1; n <= STAR_LEVELS; n++) {
      const L = starLevel(p, n);
      expect(Number.isFinite(L.par), `${p}${n}`).toBe(true);
      expect(L.stars.length).toBeGreaterThanOrEqual(2);
      expect(L.stars.length).toBeLessThanOrEqual(6);
      expect(L.rocks.length).toBeLessThanOrEqual(6);
      const all = [L.from, ...L.stars, ...L.rocks];
      expect(new Set(all).size).toBe(all.length);
      if (p === 'b') for (const s of L.stars) expect(colour(s)).toBe(colour(L.from));
      expect(L.par).toBe(starPar(p, L.from, L.stars, L.rocks));
    }
  });
  test('the same level comes back the same', () => {
    expect(starLevel('q', 7)).toEqual(starLevel('q', 7));
  });
  test('levels get harder: par never falls, easy first, longer last', () => {
    for (const p of HEROES) {
      let last = 0;
      for (let n = 1; n <= STAR_LEVELS; n++) { const par = starLevel(p, n).par; expect(par, `${p}${n}`).toBeGreaterThanOrEqual(last); last = par; }
      const a = starLevel(p, 1), z = starLevel(p, 10);
      expect(a.par).toBeLessThanOrEqual(3);
      expect(z.par).toBeGreaterThanOrEqual(6);
      expect(a.stars.length).toBe(2);
      expect(a.rocks.length).toBe(0);
      expect(z.stars.length).toBe(6);
    }
  });
});

test('stars: par is 3, two more is 2, else 1', () => {
  expect(starScore(3, 3)).toBe(3);
  expect(starScore(5, 3)).toBe(2);
  expect(starScore(6, 3)).toBe(1);
});
