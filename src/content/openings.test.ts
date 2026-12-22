import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { loadOpenings, openingName, searchOpenings } from './openings.ts';
import { lessonFor } from '../ui/openingLesson.ts';

const after = (moves: string) => { const g = new Chess(); for (const m of moves.split(' ')) g.move(m); return g.fen(); };

describe('openings', () => {
  it('names a known position once loaded', async () => {
    await loadOpenings();
    expect(openingName(after('e4 e5 Nf3 Nc6 Bc4'))).toBe('Italian Game');
    expect(openingName(after('d4 d5 c4'))).toBe("Queen's Gambit");
    expect(openingName(after('e4 c5'))).toBe('Sicilian Defense');
    expect(openingName(after('a3 h6 h3 a6'))).toBeNull();
  });
  it('searches by every word, shortest lines first', async () => {
    const r = await searchOpenings('london system');
    expect(r.total).toBeGreaterThan(3);
    expect(r.results[0]!.name).toMatch(/London System/);
    expect((await searchOpenings('   ')).total).toBe(0);
    expect((await searchOpenings('zzzz')).total).toBe(0);
  });
  it('links openings that have a written lesson', () => {
    expect(lessonFor('e4 e5 Nf3 Nc6 Bc4'.split(' '))).toBe('italian');
    expect(lessonFor('e4 c5'.split(' '))).toBeNull();
  });
});
