import { describe, expect, test } from 'vitest';
import { fresh, streak, week } from '../srs.ts';
import { newBadges } from '../rewards.ts';
import { lessonsIn } from '../lessons.ts';
import { CARD_IDS, bossOpen, cardsOf, fun, gameOpen, recordBoss, recordCapture, recordKing, recordPawns, recordStars, starOpen, starTotal } from './progress.ts';

const D = 100;

describe('fun progress', () => {
  test('an old profile without games starts at zero', () => {
    const s = fresh();
    expect(s.fun).toBeUndefined();
    expect(fun(s)).toEqual({ stars: {}, pawns: 0, capture: 0, king: 0, boss: {} });
    expect(starTotal(s)).toEqual({ got: 0, max: 120 });
  });
  test('star XP counts only the new stars, and the party is for the first three', () => {
    const s = fresh();
    expect(recordStars(s, 'n', 1, 2, D)).toEqual({ xp: 10, party: false });
    expect(recordStars(s, 'n', 1, 3, D)).toEqual({ xp: 5, party: true });
    expect(recordStars(s, 'n', 1, 3, D)).toEqual({ xp: 0, party: false });
    expect(s.xp).toBe(15);
    expect(starTotal(s).got).toBe(3);
  });
  test('the next star level opens after the last one has a star', () => {
    const s = fresh();
    expect(starOpen(s, 'n', 1)).toBe(true);
    expect(starOpen(s, 'n', 2)).toBe(false);
    recordStars(s, 'n', 1, 1, D);
    expect(starOpen(s, 'n', 2)).toBe(true);
  });
  test('save the king opens after the check lesson', () => {
    const s = fresh();
    expect(gameOpen(s, 'stars') && gameOpen(s, 'pawns') && gameOpen(s, 'capture')).toBe(true);
    expect(gameOpen(s, 'king')).toBe(false);
    s.done.check = 1;
    expect(gameOpen(s, 'king')).toBe(true);
  });
  test('a boss opens when its stage is done', () => {
    const s = fresh();
    expect(bossOpen(s, 'basics')).toEqual({ open: false, done: 0, total: 12 });
    for (const id of lessonsIn('basics')) s.done[id] = 1;
    expect(bossOpen(s, 'basics')).toEqual({ open: true, done: 12, total: 12 });
  });
  test('a boss gives 50 XP the first time, 10 after, and a loss still counts the day', () => {
    const s = fresh();
    expect(recordBoss(s, 'basics', false, D)).toEqual({ xp: 0, party: false });
    expect(s.log[D]!.fun).toBe(1);
    expect(recordBoss(s, 'basics', true, D)).toEqual({ xp: 50, party: true });
    expect(recordBoss(s, 'basics', true, D)).toEqual({ xp: 10, party: false });
    expect(s.fun!.boss.basics).toBe(D);
    expect(newBadges(s, D)).toContain('boss_basics');
  });
  test('pawn race, capture and king keep their best and give their XP', () => {
    const s = fresh();
    expect(recordPawns(s, 1, true, D)).toEqual({ xp: 10, party: false });
    expect(recordPawns(s, 1, false, D)).toEqual({ xp: 0, party: false });
    expect(fun(s).pawns).toBe(1);
    expect(recordPawns(s, 3, true, D)).toEqual({ xp: 10, party: true });
    expect(recordCapture(s, 5, D)).toEqual({ xp: 10, best: 5, newBest: true, party: false });
    expect(recordCapture(s, 3, D)).toEqual({ xp: 6, best: 5, newBest: false, party: false });
    expect(recordCapture(s, 9, D)).toMatchObject({ best: 9, newBest: true, party: true });
    expect(recordKing(s, 3, 10, D)).toEqual({ xp: 10, party: true });
    expect(recordKing(s, 2, 9, D)).toEqual({ xp: 9, party: false });
    expect(fun(s).king).toBe(3);
  });
  test('a day with only games keeps the streak and counts as active', () => {
    const s = fresh();
    recordStars(s, 'r', 1, 1, D);
    expect(streak(s, D)).toBe(1);
    expect(week(s, D).active).toBe(1);
    expect(s.log[D]).toMatchObject({ lessons: 0, games: 0, fun: 1 });
  });
});

describe('cards', () => {
  test('86 cards: lessons, games and bosses', () => {
    expect(CARD_IDS).toHaveLength(86);
    expect(CARD_IDS.filter(c => c.startsWith('lesson:'))).toHaveLength(78);
    expect(CARD_IDS.slice(-8)).toEqual(['game:stars', 'game:pawns', 'game:capture', 'game:king', 'boss:basics', 'boss:opening', 'boss:middlegame', 'boss:endgame']);
  });
  test('cards come from what was done', () => {
    const s = fresh();
    expect(cardsOf(s)).toEqual([]);
    s.done.rook = 1;
    expect(cardsOf(s)).toContain('lesson:rook');
    recordStars(s, 'q', 1, 1, D);
    expect(cardsOf(s)).toContain('game:stars');
    recordCapture(s, 1, D);
    expect(cardsOf(s)).not.toContain('game:capture');
    recordCapture(s, 2, D);
    expect(cardsOf(s)).toContain('game:capture');
    recordBoss(s, 'basics', true, D);
    expect(cardsOf(s)).toContain('boss:basics');
  });
});
