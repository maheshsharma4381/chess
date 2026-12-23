// Two children play each other on one phone, to the end: the result screen names the winner and offers a rematch.
import { test, expect } from '@playwright/test';
import { fakeVoice, move, piece, noOverflow, watchErrors, tab } from './helpers.ts';

test('a friend game ends on the result screen, without a rating, and can be replayed', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await page.getByRole('button', { name: 'आगे' }).click();
  await page.locator('.opts button').first().click();
  await page.getByRole('button', { name: 'आगे' }).click();
  await page.getByRole('button', { name: /शुरू/ }).click();
  await piece(page, 'a1', 'wr');
  await page.keyboard.press('Escape');

  await tab(page, 'खेलो').click();
  await page.locator('section', { hasText: 'दोस्त के साथ खेलो' }).getByRole('button', { name: /शुरू/ }).click();
  await move(page, 'f2', 'f3');
  await move(page, 'e7', 'e5');
  await move(page, 'g2', 'g4');
  await move(page, 'd8', 'h4');

  await expect(page.locator('h1')).toContainText('काले मोहरे जीत गए', { timeout: 10_000 });
  await expect(page.locator('#main').getByText(/रेटिंग/)).toHaveCount(0);
  await noOverflow(page);

  await page.getByRole('button', { name: 'फिर से खेलो' }).click();
  await piece(page, 'f2', 'wp');
  await piece(page, 'd8', 'bq');
  await expect(page.locator('#board .q').first()).toHaveAttribute('data-s', 'a8');
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});
