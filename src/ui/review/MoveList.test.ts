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

test('the moves are one list, each named with its number and side', () => {
  for (const html of [list('w', '1. f3 e5 2. g4'), list(null, '1. f3 e5')]) {
    expect(html).toMatch(/<ol[^>]*aria-label="सारी चालें"/);
    expect(html).toContain('aria-label="1. सफ़ेद f3"');
    expect(html).toContain('aria-label="1. काला e5"');
  }
  // The number is written once for the pair.
  expect(list('w', '1. f3 e5').match(/>1\.</g)).toHaveLength(1);
});

test('a game that starts with Black to move says so', () => {
  const html = list(null, '1... e5 2. e4', 'rnbqkbnr/pppppppp/8/8/8/5P2/PPPPP1PP/RNBQKBNR b KQkq - 0 1');
  expect(html).toContain('>1…</span>');
  expect(html).toContain('aria-label="1. काला e5"');
});
