import { describe, expect, it } from 'vitest';
import { choosePuzzle } from './puzzles.ts';

const P = (id: string, rating: number) => ({ id, fen: '', moves: [], rating, theme: 'fork' });

describe('choosePuzzle', () => {
  const list = [P('a', 600), P('b', 800), P('c', 820), P('d', 1500), P('e', 1800)];
  it('picks near the learner rating and skips seen ones', () => {
    for (let i = 0; i < 20; i++) {
      const p = choosePuzzle(list, { rating: 800, solved: 0, tried: 0, seen: ['b'] }, () => (i % 3) / 3);
      expect(p).not.toBeNull();
      expect(p!.id).not.toBe('b');
    }
    expect(choosePuzzle(list, { rating: 1800, solved: 0, tried: 0, seen: [] }, () => 0)!.id).toBe('e');
  });
  it('repeats when every puzzle was seen, and returns null for an empty list', () => {
    expect(choosePuzzle([P('a', 600)], { rating: 800, solved: 0, tried: 0, seen: ['a'] }, () => 0)!.id).toBe('a');
    expect(choosePuzzle([], { rating: 800, solved: 0, tried: 0, seen: [] })).toBeNull();
  });
});
