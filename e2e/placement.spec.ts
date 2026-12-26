// The placement test on first open (spec 2026-12-27 coaching room, section 7).
import { test, expect, type Page } from '@playwright/test';
import { Chess } from 'chess.js';
import { fakeVoice, move, onboard, piece } from './helpers.ts';
import rows from '../src/content/placement.json' with { type: 'json' };

type Row = [string, string, [string, string], number, string];
const ROWS = rows as unknown as Row[];

/** Welcome, then the choice: the short test. */
async function toTest(page: Page) {
  await fakeVoice(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'शुरू करें', exact: true }).click();
  await page.getByRole('button', { name: 'छोटा टेस्ट शुरू करें (लगभग 2 मिनट)', exact: true }).click();
  await expect(page.locator('#board')).toBeVisible();
}

/** Wait until the board shows the position after the opponent's first move: every square as it should be. */
async function oppPlayed(page: Page, fen: string, [opp]: [string, string]) {
  const g = new Chess(fen);
  g.move({ from: opp.slice(0, 2), to: opp.slice(2, 4), promotion: opp[4] ?? 'q' });
  const want = g.board().flat().filter(x => x).map(x => `${x!.square}:${x!.color}${x!.type}`).sort().join(' ');
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('#board [data-s] i')]
    .map(i => `${i.parentElement!.dataset.s}:${i.className}`).sort().join(' ')), { timeout: 20_000 }).toBe(want);
}

test('the test places a strong player in the middlegame', async ({ page }) => {
  test.setTimeout(120_000);
  await toTest(page);
  // No teaching aids in the test, and no tabs
  await expect(page.locator('#tools').getByRole('button', { name: 'इशारा', exact: true })).toHaveCount(0);
  await expect(page.locator('#tools').getByRole('button', { name: 'बोलिए', exact: true })).toHaveCount(0);
  await expect(page.locator('#lessonbar h2')).toHaveText('छोटा टेस्ट');
  await expect(page.locator('nav.tabs')).toHaveCount(0);
  for (const [, fen, moves] of ROWS) {
    await oppPlayed(page, fen, moves);
    await move(page, moves[1].slice(0, 2), moves[1].slice(2, 4));
  }
  await expect(page.locator('h1')).toHaveText('आप यहाँ से शुरू करेंगे: मिडिलगेम', { timeout: 20_000 });
  await expect(page.locator('#main')).toContainText('छह में से 6 सही');
  await page.getByRole('button', { name: 'पहली क्लास शुरू करें', exact: true }).click();
  await expect(page.locator('#lessonbar h2')).toHaveText('फोर्क · समझिए');
});

test('skipping everything starts at the basics', async ({ page }) => {
  await toTest(page);
  for (const [, fen, moves] of ROWS) {
    await oppPlayed(page, fen, moves);
    await page.locator('#tools').getByRole('button', { name: 'पता नहीं', exact: true }).click();
  }
  await expect(page.locator('h1')).toHaveText('आप यहाँ से शुरू करेंगे: मोहरों की चाल', { timeout: 20_000 });
  await page.getByRole('button', { name: 'पहली क्लास शुरू करें', exact: true }).click();
  await piece(page, 'a1', 'wr');
  await expect(page.locator('#lessonbar h2')).toHaveText('रूक · समझिए');
});

test('leaving the test goes back to the welcome', async ({ page }) => {
  await toTest(page);
  await oppPlayed(page, ROWS[0]![1], ROWS[0]![2]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'छोटा टेस्ट शुरू करें (लगभग 2 मिनट)', exact: true })).toBeVisible();
  await expect(page.locator('nav.tabs')).toHaveCount(0);
  // Still not set up: a reload comes back to the welcome
  await page.reload();
  await expect(page.locator('nav.tabs')).toHaveCount(0);
});

test('I know my level still works in under 30 seconds', async ({ page }) => {
  await fakeVoice(page);
  const t0 = Date.now();
  await page.goto('/');
  await onboard(page);
  await piece(page, 'a1', 'wr');
  expect(Date.now() - t0).toBeLessThan(30_000);
});
