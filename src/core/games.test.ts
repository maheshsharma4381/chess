import { describe, test, expect } from 'vitest';
import { MAX_GAMES, addGame, gameById, newGameId } from './games.ts';
import { fresh, restore } from './srs.ts';
import type { GameRecord } from './types.ts';

const rec = (id: string): GameRecord => ({ id, date: 1, pgn: '1. e4', side: 'w', opp: 1, result: 'draw', attempts: [] });

describe('kept games', () => {
  test('addGame keeps newest first and at most 20', () => {
    const s = fresh();
    for (let i = 1; i <= 21; i++) addGame(s, rec(`g${i}`));
    expect(MAX_GAMES).toBe(20);
    expect(s.games).toHaveLength(20);
    expect(s.games[0]!.id).toBe('g21');
    expect(s.games.at(-1)!.id).toBe('g2');
  });
  test('gameById finds and misses', () => {
    const s = fresh();
    addGame(s, rec('a'));
    expect(gameById(s, 'a')?.pgn).toBe('1. e4');
    expect(gameById(s, 'zz')).toBeUndefined();
  });
  test('restore of an old state without games gives []', () => {
    expect(restore({ xp: 5 }).games).toEqual([]);
  });
  test('newGameId gives different ids, also without randomUUID', () => {
    expect(newGameId()).not.toBe(newGameId());
    const real = crypto.randomUUID;
    Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });
    try { expect(newGameId()).toMatch(/^[0-9a-z]+$/); }
    finally { Object.defineProperty(crypto, 'randomUUID', { value: real, configurable: true }); }
  });
});
