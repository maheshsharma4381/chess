import { test, expect } from 'vitest';
import { t } from '../../content/i18n/index.ts';
import type { GameRecord, Line } from '../../core/types.ts';
import { buildReview } from '../../core/review.ts';
import { evalText, momentsOf } from './coach.ts';

const tr = (p: string, v?: Record<string, string | number | undefined>) => t('hi', p, v);
const white = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const black = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';

test('the evaluation is in pawns from White’s side, or the moves to mate', () => {
  expect(evalText({ cp: 130, pv: [] }, white, tr)).toBe('+1.3');
  expect(evalText({ cp: 130, pv: [] }, black, tr)).toBe('-1.3');
  expect(evalText({ cp: -4, pv: [] }, black, tr)).toBe('0.0');
  expect(evalText({ mate: -3, pv: [] }, white, tr)).toBe('मात 3 में');
});

const line = (cp: number, ...pv: string[]): Line => ({ cp, pv });
const fool: GameRecord = {
  id: 'g', date: 1, pgn: '1. f3 e5 2. g4 Qh4#', side: null, opp: 'friend', result: 'b', attempts: [],
  evals: [[line(20, 'e2e4')], [line(200, 'e7e5'), line(90, 'd7d5')], [line(-200, 'e2e3')], [{ mate: 1, pv: ['d8h4'] }, line(300, 'e5e4')], null]
};

test('a friend game has White’s moments and then Black’s; a coach game only the child’s', () => {
  const both = momentsOf(fool, buildReview(fool), 'hi', tr);
  expect(both.map(m => [m.view.at, m.lines[0]])).toEqual([
    [1, 'यहाँ से खेल का पलड़ा सफ़ेद के ख़िलाफ़ हो गया।'], [3, 'आइए, सफ़ेद की सबसे कमज़ोर चाल देखें।'], [4, 'काले की यह चाल अच्छी रही।']
  ]);
  for (const m of both) expect(m.lines[1]).toBeTruthy();
  const mine = { ...fool, side: 'w' as const, opp: 1 };
  expect(momentsOf(mine, buildReview(mine), 'hi', tr).map(m => m.lines[0])).toEqual(['यहाँ से खेल का पलड़ा आपके ख़िलाफ़ हो गया।', 'आइए, आपकी सबसे कमज़ोर चाल देखें।']);
});

test('a moment on a taken-back move shows the first try', () => {
  const r: GameRecord = {
    ...fool, pgn: '1. f3 e5 2. e3', side: 'w', opp: 1,
    attempts: [{ ply: 2, uci: 'g2g4', san: 'g4', after: [{ mate: 1, pv: ['d8h4'] }] }],
    evals: [...fool.evals!.slice(0, 3), [line(200, 'd7d5')]]
  };
  expect(momentsOf(r, buildReview(r), 'hi', tr).at(-1)!.view).toEqual({ at: 3, attempt: true });
});

test('every fact with a puzzle theme has a sentence for the summary', async () => {
  const { PRIORITY } = await import('../../core/facts.ts');
  const { themeFor } = await import('../../core/review.ts');
  for (const id of Object.keys(PRIORITY) as (keyof typeof PRIORITY)[]) {
    if (!themeFor(id)) continue;
    for (const lang of ['hi', 'en'] as const) expect(t(lang, 'review.weak.' + id), id).not.toBe('review.weak.' + id);
  }
});
