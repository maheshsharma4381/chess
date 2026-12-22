import { describe, test, expect } from 'vitest';
import { intent, normalise, parseMove, findTerm, type Intent } from './intent.ts';
import cases from './intent.fixture.json' with { type: 'json' };

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const LESSONS = ['italian', 'london', 'caro', 'queens'];
type Case = { text: string; kind: string; cmd?: string; move?: string; term?: string; stage?: string; id?: string; lang?: string };

function matches(got: Intent, c: Case): boolean {
  if (got.kind !== c.kind) return false;
  const g = got as Record<string, unknown>;
  for (const k of ['cmd', 'move', 'term', 'stage', 'id', 'lang'] as const) if (c[k] !== undefined && g[k] !== c[k]) return false;
  return true;
}

describe('test set of spoken sentences (PRD 8.4)', () => {
  const list = cases as Case[];
  test('at least 150 sentences in Hindi, English and mixed', () => {
    expect(list.length).toBeGreaterThanOrEqual(150);
    expect(list.filter(c => /[\u0900-\u097F]/.test(c.text)).length).toBeGreaterThanOrEqual(40);
  });
  test('85% or more go to the right intent', () => {
    const wrong = list.filter(c => !matches(intent(c.text, START, LESSONS), c));
    const share = 1 - wrong.length / list.length;
    if (wrong.length) console.log('Wrong:', wrong.map(c => `${c.text} -> ${JSON.stringify(intent(c.text, START, LESSONS))}`).join('\n'));
    expect(share).toBeGreaterThanOrEqual(0.85);
  });
  test('no sentence is wrongly taken as a command that ends the game', () => {
    for (const c of list) {
      const got = intent(c.text, START, LESSONS);
      const ends = got.kind === 'cmd' && (got.cmd === 'free' || got.cmd === 'home');
      if (ends) expect(c.kind === 'cmd' && c.cmd === got.cmd, c.text).toBe(true);
    }
  });
});

describe('normaliser (PRD 9)', () => {
  test('piece names in Hindi and mis-hearings', () => {
    expect(normalise('Night')).toBe('knight');
    expect(normalise('घोड़ा')).toBe('knight');
    expect(normalise('हाथी')).toBe('rook');
    expect(normalise('ऊँट')).toBe('bishop');
    expect(normalise('वज़ीर')).toBe('queen');
    expect(normalise('रानी')).toBe('queen');
    expect(normalise('राजा')).toBe('king');
    expect(normalise('प्यादा')).toBe('pawn');
    expect(normalise('e४')).toBe('e4');
  });
  test('spoken moves', () => {
    expect(parseMove('ef three knight', START)).toBe('Nf3');
    expect(parseMove('night to see three', START)).toBe('Nc3');
    expect(parseMove('ई चार', START)).toBe('e4');
    expect(parseMove('e2 e4', START)).toBe('e4');
    expect(parseMove('knight e5', START)).toBeNull();
    expect(parseMove('castle', 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')).toBe('O-O');
    expect(parseMove('long castle', 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')).toBe('O-O-O');
    expect(parseMove('बड़ा कैसल', 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')).toBe('O-O-O');
  });
  test('glossary terms', () => {
    expect(findTerm('fork kya hai')).toBe('fork');
    expect(findTerm('पिन')).toBe('pin');
    expect(findTerm('purple')).toBeNull();
  });
  test('honorific ji is not a square letter', () => {
    expect(parseMove('haan ji do', START)).toBeNull();
  });
});
