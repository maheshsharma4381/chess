import { test, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MoveList } from './MoveList.tsx';
import { buildReview } from '../../core/review.ts';
import { t } from '../../content/i18n/index.ts';

vi.mock('../ctx.tsx', () => ({ useApp: () => ({ tr: (p: string, v?: Record<string, string | number>) => t('hi', p, v) }) }));

const list = (side: 'w' | null, pgn: string, start?: string) => renderToStaticMarkup(createElement(MoveList, {
  review: buildReview({ id: 'g', date: 0, pgn, side, opp: side ? 1 : 'friend', result: 'draw', attempts: [], ...(start ? { start } : {}) }),
  at: 0, onMove() {}, onAttempt() {}
}));

test('the two columns are headed सफ़ेद and काला, in coach and friend games', () => {
  for (const html of [list('w', '1. f3 e5 2. g4'), list(null, '1. f3 e5')]) {
    expect(html).toMatch(/<table[^>]*aria-label="सारी चालें"/);
    expect(html).toMatch(/<th scope="col">सफ़ेद<\/th><th scope="col">काला<\/th>/);
    expect(html).toContain('<th scope="row">1.</th>');
  }
});

test('a game that starts with Black to move leaves the White cell of its first row empty', () => {
  const html = list(null, '1... e5 2. e4', 'rnbqkbnr/pppppppp/8/8/8/5P2/PPPPP1PP/RNBQKBNR b KQkq - 0 1');
  expect(html).toMatch(/<th scope="row">1\.<\/th><td><\/td><td><div><button[^>]*>e5/);
});
