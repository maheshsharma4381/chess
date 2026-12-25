import { test, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Profile } from './Profile.tsx';
import { fresh } from '../../core/srs.ts';
import { t } from '../../content/i18n/index.ts';

vi.mock('../ctx.tsx', () => ({
  useApp: () => ({
    // No engine lines: only a stored accuracy can be shown.
    s: { ...fresh(), games: [{ id: 'g', date: 20000, pgn: '1. e4 e5', side: 'w', opp: 1, result: 'draw', attempts: [], accuracy: { w: 42 } }] },
    lang: 'hi', tr: (p: string, v?: Record<string, string | number>) => t('hi', p, v),
    me: { id: 'p', name: 'x', avatar: { piece: 'n', colour: 'gold' } }, profiles: { current: 'p', list: [] },
    go() {}, openReview() {}
  })
}));

test('past games show the accuracy stored on the record', () => {
  expect(renderToStaticMarkup(createElement(Profile))).toContain('सटीकता 42%');
});
