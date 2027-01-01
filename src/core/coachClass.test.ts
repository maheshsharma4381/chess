import { describe, expect, it } from 'vitest';
import { buildCard, type Card } from './card.ts';
import { fresh } from './srs.ts';
import { addCard, ago, attention, classSummary, cleanName, emptyClass, mergeClass, parseClass, suggest, MAX_STUDENTS, type ClassData } from './coachClass.ts';

const NOW = 20000;
const base: Card = { ...buildCard(fresh(), 'Student1', NOW), act: 4 };
const card = (over: Partial<Card> = {}): Card => ({ ...base, ...over });
const withDone = (ids: string[]): string => {
  const s = fresh();
  for (const k of ids) s.done[k] = 1;
  return buildCard(s, 'Student1', NOW).done;
};

function classOf(...cards: [string, string, Card[]][]): ClassData {
  return { lang: 'hi', students: cards.map(([id, name, cs]) => ({ id, name, added: NOW, cards: cs.map(c => ({ ...c, id })) })) };
}

describe('addCard', () => {
  it('a new student needs a name', () => {
    const c = emptyClass('hi');
    expect(addCard(c, card(), undefined, NOW)).toBe('new');
    expect(addCard(c, card(), '   ', NOW)).toBe('new');
    expect(c.students).toHaveLength(0);
    expect(addCard(c, card(), '  Aarav  ', NOW)).toBe('added');
    expect(c.students[0]).toMatchObject({ id: 'Student1', name: 'Aarav', added: NOW });
  });

  it('same day replaces, newer appends, older is ignored', () => {
    const c = emptyClass('hi');
    addCard(c, card({ d: 10, pz: 800 }), 'A', NOW);
    expect(addCard(c, card({ d: 10, pz: 820 }), undefined, NOW)).toBe('replaced');
    expect(c.students[0]!.cards.map(x => x.pz)).toEqual([820]);
    expect(addCard(c, card({ d: 17, pz: 840 }), undefined, NOW)).toBe('added');
    expect(addCard(c, card({ d: 12, pz: 999 }), undefined, NOW)).toBe('old');
    expect(c.students[0]!.cards.map(x => x.d)).toEqual([10, 17]);
  });

  it('keeps the newest 12 cards', () => {
    const c = emptyClass('hi');
    for (let d = 1; d <= 14; d++) addCard(c, card({ d }), 'A', NOW);
    expect(c.students[0]!.cards).toHaveLength(12);
    expect(c.students[0]!.cards[0]!.d).toBe(3);
  });

  it(`refuses student number ${MAX_STUDENTS + 1}`, () => {
    const c = emptyClass('hi');
    for (let i = 0; i < MAX_STUDENTS; i++) expect(addCard(c, card({ id: 'S' + String(i).padStart(7, '0') }), 'N', NOW)).toBe('added');
    expect(addCard(c, card({ id: 'Zzzzzzzz' }), 'N', NOW)).toBe('full');
    expect(c.students).toHaveLength(MAX_STUDENTS);
  });

  it('refuses a card dated in the future, so a wrong phone clock cannot freeze a student', () => {
    const c = emptyClass('hi');
    expect(addCard(c, card({ d: NOW + 2 }), 'A', NOW)).toBe('future');
    expect(c.students).toHaveLength(0);
    addCard(c, card({ d: NOW }), 'A', NOW);
    expect(addCard(c, card({ d: NOW + 30 }), undefined, NOW)).toBe('future');
    expect(addCard(c, card({ d: NOW + 1 }), undefined, NOW)).toBe('added');
  });

  it('cleanName trims and cuts to 20', () => {
    expect(cleanName('<b>Very long name</b> extra')).toBe('<b>Very long name</b');
    expect(cleanName('  Meera ')).toBe('Meera');
    expect(cleanName('   ')).toBe('');
  });
});

describe('attention', () => {
  const st = (...cs: Card[]) => ({ id: 'Student1', name: 'A', added: NOW, cards: cs });
  it('gives the reasons in order', () => {
    expect(attention(st(card({ d: NOW - 8 })), NOW)).toEqual({ key: 'stale', n: 8 });
    expect(attention(st(card({ d: NOW - 7 })), NOW)).toBeNull();
    expect(attention(st(card({ d: NOW - 7, pz: 812 }), card({ d: NOW, pz: 760 })), NOW)).toEqual({ key: 'drop' });
    expect(attention(st(card({ d: NOW - 7, pz: 812 }), card({ d: NOW, pz: 770 })), NOW)).toBeNull();
    expect(attention(st(card({ d: NOW - 7, gr: 640 }), card({ d: NOW, gr: 610 })), NOW)).toEqual({ key: 'drop' });
    expect(attention(st(card({ d: NOW - 7, gr: 640 }), card({ d: NOW, gr: 611 })), NOW)).toBeNull();
    expect(attention(st(card({ d: NOW, act: 1 })), NOW)).toEqual({ key: 'low' });
    expect(attention(st(card({ d: NOW - 20, pz: 900 }), card({ d: NOW - 9, pz: 700, act: 0 })), NOW)).toEqual({ key: 'stale', n: 9 });
  });
});

it('ago', () => {
  expect(ago(NOW, NOW)).toEqual({ key: 'today', n: 0 });
  expect(ago(NOW - 1, NOW)).toEqual({ key: 'yesterday', n: 1 });
  expect(ago(NOW - 5, NOW)).toEqual({ key: 'days', n: 5 });
});

describe('classSummary', () => {
  it('names the most common weakest part and the lesson most of them still need', () => {
    const c = classOf(
      ['Student1', 'A', [card({ parts: [80, 70, 40], done: withDone([]) })]],
      ['Student2', 'B', [card({ parts: [80, 70, 40], done: withDone(['opposition']) })]],
      ['Student3', 'C', [card({ parts: [30, 70, 40] })]]
    );
    expect(classSummary(c)).toEqual({ part: 'endgame', n: 2, lesson: 'lucena' });
  });
  it('needs two students with a weakest part', () => {
    expect(classSummary(classOf(['Student1', 'A', [card({ parts: [80, 70, 40] })]], ['Student2', 'B', [card({ parts: [80, null, null] })]]))).toBeNull();
  });
  it('has no lesson when they have done them all', () => {
    const all = withDone(['opposition', 'lucena', 'queenmate', 'tworooks', 'rookmate', 'square', 'breakthrough', 'triangle', 'philidor', 'queenpawn', 'wrongbishop', 'pawnrace', 'zugzwang', 'reti', 'saavedra', 'simplify']);
    const c = classOf(['Student1', 'A', [card({ parts: [80, 70, 40], done: all })]], ['Student2', 'B', [card({ parts: [80, 70, 40], done: all })]]);
    expect(classSummary(c)).toEqual({ part: 'endgame', n: 2, lesson: null });
  });
});

it('suggest: two lessons of the weakest part, then the weakness lesson, no duplicates', () => {
  expect(suggest(card({ parts: [80, null, null], weak: 'constructor' as never, weakN: 1 }))).toEqual([]);
  expect(suggest(card({ parts: [80, 70, 40], done: withDone([]), weak: 'losesOpposition', weakN: 2 }))).toEqual(['opposition', 'lucena']);
  expect(suggest(card({ parts: [80, 70, 40], done: withDone(['opposition']), weak: 'allowsFork', weakN: 1 }))).toEqual(['lucena', 'queenmate', 'fork']);
  expect(suggest(card({ parts: [80, null, null], weak: 'hangs', weakN: 1 }))).toEqual([]);
});

describe('backup', () => {
  const good = () => classOf(['Student1', 'Aarav', [card({ d: 10 }), card({ d: 17 })]]);
  it('parseClass accepts our own file', () => {
    expect(parseClass(JSON.parse(JSON.stringify(good())))).toEqual(good());
  });
  it('parseClass refuses anything else', () => {
    const g = good();
    for (const bad of [
      null, {}, { a: 1 }, { lang: 'fr', students: [] }, { lang: 'hi', students: {} },
      { ...g, students: [{ ...g.students[0]!, cards: [card({ id: 'Other123' })] }] },
      { ...g, students: [{ ...g.students[0]!, cards: [{ ...card(), act: 9 }] }] },
      { ...g, students: [{ ...g.students[0]!, cards: [] }] },
      { ...g, students: [{ ...g.students[0]!, name: '  ' }] },
      { lang: 'hi', students: Array.from({ length: MAX_STUDENTS + 1 }, (_, i) => ({ ...g.students[0]!, id: 'S' + String(i).padStart(7, '0'), cards: [card({ id: 'S' + String(i).padStart(7, '0') })] })) }
    ]) expect(parseClass(bad), JSON.stringify(bad)?.slice(0, 80)).toBeNull();
  });
  it('mergeClass adds new students and new cards only', () => {
    const into = good();
    const from = classOf(['Student1', 'Other name', [card({ d: 17 }), card({ d: 24 })]], ['Student2', 'Meera', [card({ d: 5 })]]);
    mergeClass(into, from, NOW);
    expect(into.students.map(s => s.name)).toEqual(['Aarav', 'Meera']);
    expect(into.students[0]!.cards.map(c => c.d)).toEqual([10, 17, 24]);
  });
});
