import { test, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ResultScreen } from './Result.tsx';
import { fresh } from '../../core/srs.ts';
import { t } from '../../content/i18n/index.ts';
import type { Result } from '../../play/session.ts';

const app = vi.hoisted(() => ({ result: null as unknown }));
vi.mock('../ctx.tsx', () => ({
  useApp: () => ({ s: fresh(), lang: 'hi', tr: (p: string, v?: Record<string, string | number>) => t('hi', p, v), result: app.result, start() {}, go() {} })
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
