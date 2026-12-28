import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { families, loadOpenings, openingName, searchOpenings } from './openings.ts';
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

describe('opening families', () => {
  it('every named line sits in the family before the colon, shortest line first, families A to Z', async () => {
    const fs = await families();
    const d = await loadOpenings();
    expect(fs.reduce((a, f) => a + f.lines.length, 0)).toBe(d.list.length);
    expect(fs.map(f => f.name)).toEqual([...fs.map(f => f.name)].sort((a, b) => a.localeCompare(b)));
    const sic = fs.find(f => f.name === 'Sicilian Defense')!;
    expect(sic.lines[0]!.moves).toEqual(['e4', 'c5']);
    expect(sic.lines.length).toBeGreaterThan(100);
    expect(sic.lines.every(l => l.name.startsWith('Sicilian Defense'))).toBe(true);
  });
});
