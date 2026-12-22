// Puzzles (PRD 6.6): a fixed puzzle file is served, so the test knows the answer.
import { test, expect } from '@playwright/test';
import { fakeVoice, move, piece, state, watchErrors } from './helpers.ts';

const PUZZLE = [['test1', 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 1', 'a7a6 h5f7', 800]];

test('a mate in 1 puzzle: the opponent moves, the learner mates, the level goes up', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.route('**/puzzles/mateIn1.json', r => r.fulfill({ json: PUZZLE }));
  await page.route('**/puzzles/fork.json', r => r.fulfill({ status: 404 }));
  await page.goto('/');
  await page.getByRole('button', { name: 'आगे' }).click();
  await page.locator('.opts button').nth(2).click();
  await page.getByRole('button', { name: /शुरू/ }).click();
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /पहेलियाँ/ }).click();
  // A theme that is not available shows a clear message
  await page.getByRole('button', { name: 'फोर्क' }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  await page.getByRole('button', { name: 'एक चाल में मात' }).click();
  await piece(page, 'a6', 'bp'); // the opponent's move from the puzzle
  await move(page, 'h5', 'f7');
  await expect(page.locator('h1')).toHaveText('पहेली हल हो गई', { timeout: 15_000 });
  const s = await state(page);
  expect(s.puzzles.solved).toBe(1);
  expect(s.puzzles.rating).toBeGreaterThan(800);
  expect(s.puzzles.seen).toContain('test1');
  expect(errs.filter(e => !/favicon|404/.test(e))).toEqual([]);
});
