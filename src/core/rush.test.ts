import { test, expect } from 'vitest';
import { RUSH, rushStart, rushTarget, pickRush, endRush } from './rush.ts';
import { fresh, restore } from './srs.ts';
import { newBadges } from './rewards.ts';

const pz = (id: string, rating: number) => ({ id, rating });

test('a run lasts three minutes with three lives', () => {
  expect(RUSH.ms).toBe(180_000);
  expect(RUSH.lives).toBe(3);
});

test('the first puzzle is 300 below the puzzle rating, kept between 500 and 1500', () => {
  expect(rushStart(800)).toBe(500);
  expect(rushStart(1100)).toBe(800);
  expect(rushStart(400)).toBe(500);
  expect(rushStart(2400)).toBe(1500);
});

test('each solved puzzle makes the next one 60 harder', () => {
  expect(rushTarget(700, 0)).toBe(700);
  expect(rushTarget(700, 5)).toBe(1000);
});

test('the next puzzle is an unused one among the six closest to the target', () => {
  const pool = [pz('a', 500), pz('b', 600), pz('c', 700), pz('d', 710), pz('e', 690), pz('f', 720), pz('g', 680), pz('h', 730), pz('i', 1500)];
  const used = new Set(['c']);
  // rnd 0 takes the closest unused, rnd just under 1 the sixth closest.
  expect(pickRush(pool, 700, used, () => 0)!.id).not.toBe('c');
  expect(['d', 'e']).toContain(pickRush(pool, 700, used, () => 0)!.id);
  const far = pickRush(pool, 700, used, () => 0.999)!;
  expect(far.id).not.toBe('i');
  expect(far.id).not.toBe('a');
});

test('when every puzzle was used, any can come again; an empty pool gives null', () => {
  const pool = [pz('a', 500)];
  expect(pickRush(pool, 500, new Set(['a']), () => 0)!.id).toBe('a');
  expect(pickRush([], 500, new Set(), () => 0)).toBeNull();
});

test('ending a run keeps the record and counts the run', () => {
  const s = fresh();
  expect(s.rush).toEqual({ best: 0, runs: 0 });
  expect(endRush(s, 7)).toEqual({ best: 7, prev: 0, newBest: true });
  expect(endRush(s, 5)).toEqual({ best: 7, prev: 7, newBest: false });
  expect(endRush(s, 7)).toEqual({ best: 7, prev: 7, newBest: false });
  expect(s.rush).toEqual({ best: 7, runs: 3 });
});

test('a run with no puzzle solved is never a record', () => {
  expect(endRush(fresh(), 0).newBest).toBe(false);
});

test('an old saved profile gets an empty rush record', () => {
  expect(restore({ ready: true }).rush).toEqual({ best: 0, runs: 0 });
  expect(restore({ rush: { best: 4 } }).rush).toEqual({ best: 4, runs: 0 });
});

test('10 and 20 in one run earn the rush badges', () => {
  const s = fresh(); s.rush.best = 10;
  expect(newBadges(s)).toEqual(['rush10']);
  s.rush.best = 20;
  expect(newBadges(s)).toEqual(['rush20']);
});
