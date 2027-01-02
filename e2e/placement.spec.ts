// The placement test on first open (spec 2026-12-27 coaching room, section 7).
import { test, expect, type Page } from '@playwright/test';
import { Chess } from 'chess.js';
import { fakeVoice, move, noOverflow, onboard, piece, tab, toStage } from './helpers.ts';
import rows from '../src/content/placement.json' with { type: 'json' };

type Row = [string, string, [string, string], number, string];
const ROWS = rows as unknown as Row[];

/** Welcome, then the choice: the short test. */
async function toTest(page: Page) {
  await fakeVoice(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'शुरू करें', exact: true }).click();
  await page.getByRole('button', { name: /^नहीं, मुझे खेलना आता है/ }).click();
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

test('the test places a strong player at the fourth stage', async ({ page }) => {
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
  await expect(page.locator('h1')).toHaveText('आप यहाँ से शुरू करेंगे: मज़बूत खेल', { timeout: 20_000 });
  await expect(page.locator('#main')).toContainText('छह में से 6 सही');
  await expect(page.locator('.route')).toContainText('पहला: स्क्यूअर।');
  await page.getByRole('button', { name: 'पहली क्लास शुरू करें', exact: true }).click();
  await expect(page.locator('#lessonbar h2')).toHaveText('स्क्यूअर · सबक');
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
  await expect(page.locator('#lessonbar h2')).toHaveText('रूक · सबक');
});

test('leaving the test goes back to the welcome', async ({ page }) => {
  await toTest(page);
  await oppPlayed(page, ROWS[0]![1], ROWS[0]![2]);
  await page.keyboard.press('Escape');
  await expect(page.getByText('क्या आप शतरंज में बिल्कुल नए हैं?')).toBeVisible();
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

test('choosing a level says where we are, the goal and how; the path opens at that stage', async ({ page }) => {
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await page.getByRole('button', { name: 'शुरू करें', exact: true }).click();
  await page.getByRole('button', { name: /^नहीं, मुझे खेलना आता है/ }).click();
  await page.getByRole('button', { name: 'मुझे अपना स्तर पता है', exact: true }).click();
  await expect(page.locator('.route')).toHaveCount(0);
  await page.locator('.opts button').nth(0).click();
  await expect(page.locator('.route')).toContainText('पहला: रूक।');
  await page.locator('.opts button').nth(3).click();
  await expect(page.locator('.route')).toContainText('पड़ाव 4, मज़बूत खेल: 12 में से 0 सबक हुए।');
  // On a small phone the three lines and the button come into view by themselves
  await expect(page.locator('.route')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'पहला सबक शुरू करें', exact: true })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'पहला सबक शुरू करें', exact: true }).click();
  await expect(page.locator('#lessonbar h2')).toContainText('सबक');
  await page.keyboard.press('Escape');
  await page.locator('nav.tabs button').nth(0).click();
  await tab(page, 'सीखें').click();
  await expect(page.locator('#main h1')).toBeFocused();
  // One stage at a time, the learner's own first, with one next lesson
  await expect(page.locator('#stage-h')).toHaveText('मज़बूत खेल');
  await expect(page.locator('.steps2 button')).toHaveCount(12);
  await expect(page.locator('.steps2 [aria-current=step]')).toHaveCount(1);
  await expect(page.locator('#main button.main')).toHaveCount(1);
  await expect(page.locator('#main button.main')).toBeInViewport({ ratio: 1 });
  // Ten stages, 78 lessons; the ones below are said to be known, and none is locked
  let n = 0;
  for (let i = 1; i <= 10; i++) { await toStage(page, i); n += await page.locator('.steps2 button').count(); await noOverflow(page); }
  expect(n).toBe(78);
  await expect(page.getByRole('button', { name: 'अगला पड़ाव', exact: true })).toBeDisabled();
  await toStage(page, 1);
  await expect(page.getByRole('button', { name: 'पिछला पड़ाव', exact: true })).toBeDisabled();
  await expect(page.locator('.stage .bubble')).toContainText('आपको ये आते हैं');
  await expect(page.locator('.steps2').getByRole('button', { name: /^रूक,/ })).toBeEnabled();
  await page.getByRole('button', { name: 'मेरे पड़ाव पर वापस', exact: true }).click();
  await expect(page.locator('#stage-h')).toHaveText('मज़बूत खेल');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
