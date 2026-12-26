import { test, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ResultScreen } from './Result.tsx';
import { fresh } from '../../core/srs.ts';
import { t } from '../../content/i18n/index.ts';
import type { Result } from '../../play/session.ts';

const app = vi.hoisted(() => ({ result: null as unknown }));
vi.mock('../ctx.tsx', () => ({
  useApp: () => ({ s: fresh(), lang: 'hi', tr: (p: string, v?: Record<string, string | number>) => t('hi', p, v), result: app.result, start() {}, go() {}, openReview() {} })
}));

const html = (r: Result) => { app.result = r; return renderToStaticMarkup(createElement(ResultScreen)); };
const game = (delta: number, helped: boolean) => html({ kind: 'game', won: true, slips: [], fen: '8/8/8/8/8/8/8/8 w - - 0 1', side: 'w', rating: { value: 600 + delta, delta, helped } });

test('the rating line says up, down or same, and mentions help only for a smaller gain', () => {
  expect(game(12, false)).toContain('+12 रेटिंग');
  expect(game(12, false)).not.toContain('मदद ली');
  expect(game(8, true)).toContain('+8 रेटिंग (मदद ली, इसलिए थोड़े कम)');
  expect(game(-9, true)).toContain('-9 रेटिंग');
  expect(game(-9, true)).not.toContain('मदद ली');
  expect(game(0, true)).toContain('रेटिंग वही रही');
  expect(game(0, true)).not.toContain('मदद ली');
});

test('new badges are shown with their names, and only when there are any', () => {
  const fix = (badges?: string[]) => html({ kind: 'fix', fixed: 1, badges });
  expect(fix(['firstWin'])).toContain('नया बैज');
  expect(fix(['firstWin'])).toContain('पहली जीत');
  expect(fix()).not.toContain('नया बैज');
});

test('a finished game offers its review instead of the mistake boards', () => {
  const fen = '8/8/8/8/8/8/8/8 w - - 0 1';
  const slips = [{ fen, played: ['g2', 'g4'] as [string, string], best: ['g1', 'f3'] as [string, string] }];
  const coach = (gameId?: string) => html({ kind: 'game', won: false, slips, fen, side: 'w', gameId });
  const friend = (gameId?: string) => html({ kind: 'friend', winner: 'b', fen, gameId });
  for (const withId of [coach('g1'), friend('g1')]) expect(withId).toMatch(/<button class="main">गेम रिव्यू<\/button>/);
  for (const without of [coach(), friend()]) expect(without).not.toContain('गेम रिव्यू');
  expect(coach('g1')).not.toContain('moments');
  expect(coach()).not.toContain('moments');
  // The review is the one main thing to do next.
  expect(coach('g1').match(/class="main"/g)).toHaveLength(1);
  expect(friend('g1').match(/class="main"/g)).toHaveLength(1);
});

test('a lesson that ends a game does not speak of mistakes to fix', () => {
  const fen = '8/8/8/8/8/8/8/8 w - - 0 1';
  const slips = [{ fen, played: ['g2', 'g4'] as [string, string], best: ['g1', 'f3'] as [string, string] }];
  expect(html({ kind: 'game', id: 'italian', won: true, slips, fen, side: 'w' })).not.toContain('सुधारनी');
  expect(html({ kind: 'game', won: true, slips, fen, side: 'w', gameId: 'g1' })).toContain('1 चाल सुधारनी');
});

test('a rush result shows the score; a new record gets its line and the confetti', () => {
  const r = (o: Partial<Extract<Result, { kind: 'rush' }>>) => html({ kind: 'rush', score: 7, best: 7, prev: 3, newBest: true, why: 'time', ...o });
  const best = r({});
  expect(best).toContain('नया रिकॉर्ड!');
  expect(best).toContain('class="confetti"');
  expect(best).toMatch(/class="rush-score"><strong>7<\/strong>/);
  expect(best).toContain('पिछला रिकॉर्ड: 3');
  expect(best.match(/class="main"/g)).toHaveLength(1);
  expect(best).toContain('फिर से खेलें');
  const not = r({ score: 4, best: 9, prev: 9, newBest: false, why: 'lives' });
  expect(not).not.toContain('confetti');
  expect(not).toContain('तीन गलतियाँ हो गईं');
  expect(not).toContain('आपका रिकॉर्ड: 9');
  expect(r({ score: 2, best: 9, prev: 9, newBest: false })).toContain('समय पूरा!');
});
