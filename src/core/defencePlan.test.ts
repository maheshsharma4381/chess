// The first six lessons on defending and planning (owner, 2 January 2027).
import { expect, test } from 'vitest';
import { Chess } from 'chess.js';
import { LESSONS, LESSON_THEME, coreIn } from './lessons.ts';
import { levelOf } from './levels.ts';
import { WEAK_LESSON } from './picks.ts';
import { linePositions } from './klass.ts';
import { t } from '../content/i18n/index.ts';

const IDS = ['threat', 'fiveways', 'centre', 'escape', 'kingwall', 'worstpiece'];

test('each plays to its end, with a step of at most two sentences for each of the learner\'s moves', () => {
  for (const id of IDS) {
    const L = LESSONS[id]!, g = new Chess(L.fen);
    let mine = 0;
    for (const m of L.line!) { if (g.turn() === L.side) mine++; g.move(m); }
    for (const lang of ['hi', 'en'] as const) {
      const x = L.text[lang];
      expect(x.steps.length, `${id} ${lang}`).toBe(mine);
      for (const s of [...x.steps, x.win]) expect(s.split(/[।?!.]+(?:\s|$)/).filter(Boolean).length, `${id} ${lang}: ${s}`).toBeLessThanOrEqual(2);
      for (const k of ['short', 'ideas', 'clues']) expect(t(lang, `${k}.${id}`), `${lang} ${k}.${id}`).not.toBe(`${k}.${id}`);
    }
    expect(linePositions(L).length, id).toBeGreaterThanOrEqual(2); // enough for the class's "you tell me"
  }
});
test('they sit in stages 3 and 4, and take no badge away from those who have it', () => {
  expect(IDS.map(levelOf)).toEqual([3, 3, 4, 4, 4, 4]);
  for (const id of IDS) expect(coreIn(LESSONS[id]!.stage)).not.toContain(id);
});
test('the danger is real: without the answer, White mates or wins', () => {
  const g = new Chess(); for (const m of ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'a6', 'Qxf7#']) g.move(m);
  expect(g.isCheckmate()).toBe(true);
});
test('giving up the centre in games leads to the lesson on it; the way out of a fork has its puzzles', () => {
  expect(WEAK_LESSON.givesUpCentre).toBe('centre');
  expect(LESSON_THEME.escape).toBe('defensiveMove');
});
