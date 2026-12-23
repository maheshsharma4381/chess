import { test, expect } from 'vitest';
import { levelOf, newBadges, BADGE_IDS } from './rewards.ts';
import { fresh } from './srs.ts';
import { t } from '../content/i18n/index.ts';

test('levels start at 0, 50, 150, 300', () => {
  expect(levelOf(0)).toEqual({ level: 1, from: 0, to: 50 });
  expect(levelOf(49).level).toBe(1); expect(levelOf(50)).toEqual({ level: 2, from: 50, to: 150 });
  expect(levelOf(300).level).toBe(4);
});
test('badges are earned once', () => {
  const s = fresh(); s.done.rook = 3;
  expect(newBadges(s, 7)).toEqual(['firstLesson']);
  expect(s.badges.firstLesson).toBe(7);
  expect(newBadges(s, 8)).toEqual([]);
});
test('beating Full strength also earns the Medium and Hard badges', () => {
  const s = fresh(); s.wins = [0, 0, 0, 1];
  expect(newBadges(s)).toEqual(['firstWin', 'beatMedium', 'beatHard', 'beatFull']);
});
test('puzzles, streak and fixed counts', () => {
  const s = fresh(); s.puzzles.solved = 10;
  for (let d = 1; d <= 7; d++) s.log[d] = { lessons: 0, games: 0, fixed: 2, moves: 0 };
  expect(newBadges(s, 7)).toEqual(expect.arrayContaining(['puzzles10', 'streak7', 'fixed10']));
});
test('every badge has a name and a how in both languages', () => {
  for (const id of BADGE_IDS) for (const l of ['hi', 'en'] as const) {
    expect(t(l, `badges.${id}.name`)).not.toBe(`badges.${id}.name`);
    expect(t(l, `badges.${id}.how`)).not.toBe(`badges.${id}.how`);
  }
});
