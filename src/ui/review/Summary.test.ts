import { test, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Summary } from './Summary.tsx';
import { fresh } from '../../core/srs.ts';
import { t } from '../../content/i18n/index.ts';
import type { Review } from '../../core/review.ts';
import type { GameRecord } from '../../core/types.ts';

vi.mock('../ctx.tsx', () => ({
  useApp: () => ({ s: fresh(), tr: (p: string, v?: Record<string, string | number>) => t('hi', p, v), start() {} })
}));

const record: GameRecord = { id: 'g', date: 1, pgn: '', side: null, opp: 'friend', result: 'b', attempts: [] };
const html = (weakness: 'earlyQueen' | 'hangs' | null, theme: string | null) => {
  const review: Review = { moves: [], fens: [], done: 1, total: 1, players: { w: { accuracy: 50, phases: {}, moments: [], weakness, theme } } };
  return renderToStaticMarkup(createElement(Summary, { record, review, onLeave() {} }));
};

test('a weakness with no puzzle theme still shows where to improve, without the puzzles button', () => {
  const out = html('earlyQueen', null);
  expect(out).toContain('सुधार कहाँ करें');
  expect(out).toContain(t('hi', 'review.weak.earlyQueen'));
  expect(out).not.toContain('<button');
});

test('a weakness with a theme has the button; no weakness, nothing', () => {
  expect(html('hangs', 'hangingPiece')).toContain('इसकी पहेलियाँ खेलो');
  expect(html(null, null)).not.toContain('सुधार कहाँ करें');
});
