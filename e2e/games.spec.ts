// खेल का मैदान (spec 2026-12-27 fun games): the Games page, a game on the board, its result, and the way back.
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, move, noOverflow, onboard, tab, watchErrors } from './helpers.ts';
import { starLevel, starNext } from '../src/core/fun/stars.ts';

const CFEN = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 0 1';

async function toGames(page: Page) {
  await fakeVoice(page);
  await page.route('**/puzzles/*.json', r => r.fulfill({ json: [['cap1', CFEN, 'a7a6 f3e5', 800]] }));
  await page.goto('/');
  await onboard(page, 0);
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await tab(page, 'सीखें').click();
  await page.getByRole('button', { name: /^खेल का मैदान/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'खेल का मैदान' })).toBeVisible();
}

/** Play the knight's first star-hunt level by its shortest route. */
async function knightLevel1(page: Page) {
  await page.getByRole('button', { name: /^घोड़ा, स्तर 1/ }).click();
  await expect(page.locator('#lessonbar.gamebar')).toContainText('चालें 0 /');
  const L = starLevel('n', 1);
  let at = L.from, left = [...L.stars];
  while (left.length) {
    const to = starNext('n', at, left, L.rocks)!;
    await move(page, at, to);
    at = to; left = left.filter(x => x !== to);
  }
}

test('Learn → Games → star hunt: three stars, a new card, the next level, and the total on the page', async ({ page }) => {
  const errs = watchErrors(page);
  await toGames(page);
  for (const name of ['तारे बटोरो', 'प्यादों की दौड़', 'मुफ़्त का माल', 'राजा बचाओ']) await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByRole('button', { name: /^राजा बचाओ/ })).toBeDisabled();
  await expect(page.getByText('"चेक" सीखने के बाद खुलेगा')).toBeVisible();
  await expect(page.locator('.game.boss').first()).toContainText('0 / 12');

  await knightLevel1(page);
  await expect(page.getByRole('img', { name: '3 में से 3 सितारे' })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('नया पत्ता')).toBeVisible();
  await expect(page.getByRole('button', { name: 'अगला स्तर' })).toBeVisible();
  await page.getByRole('button', { name: 'खेल का मैदान', exact: true }).click();
  await expect(page.locator('[data-game=stars]')).toContainText('★ 3 / 120');
  expect(errs).toEqual([]);
});

test('the board exit says Games, and Escape goes back there', async ({ page }) => {
  await toGames(page);
  await page.getByRole('button', { name: /^घोड़ा, स्तर 1/ }).click();
  await expect(page.locator('#tools .exit')).toHaveText('खेल का मैदान');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { level: 1, name: 'खेल का मैदान' })).toBeVisible();
});

test('free capture: take the free piece and the bar counts it', async ({ page }) => {
  await toGames(page);
  await page.getByRole('button', { name: /^मुफ़्त का माल/ }).click();
  await expect(page.locator('#board [data-s=a6] i.bp')).toHaveCount(1, { timeout: 10_000 });
  await expect(page.getByRole('timer')).toBeVisible();
  await move(page, 'f3', 'e5');
  await expect(page.locator('#lessonbar.gamebar')).toContainText('1 पकड़े');
});

test('pawn race: the coach answers a move', async ({ page }) => {
  await toGames(page);
  await page.getByRole('button', { name: /^प्यादों की दौड़/ }).click();
  await expect(page.locator('#lessonbar.gamebar')).toContainText('आपके 3 · कोच के 3');
  await move(page, 'd2', 'd4');
  // A piece being moved can be off the board for a moment (no parent): that read counts as "not yet", and the poll tries again.
  await expect.poll(() => page.locator('#board i.bp').evaluateAll(es => es.some(e => !e.parentElement) ? 'c7,d7,e7' : es.map(e => (e.parentElement as HTMLElement).dataset.s).join())).not.toBe('c7,d7,e7');
});

test('the Games page and the star-hunt board fit a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await toGames(page);
  await noOverflow(page);
  await page.getByRole('button', { name: /^घोड़ा, स्तर 1/ }).click();
  await expect(page.locator('#board .mk.star').first()).toBeVisible();
  await noOverflow(page);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('three stars show no confetti', async ({ page }) => {
    await toGames(page);
    await knightLevel1(page);
    await expect(page.getByRole('img', { name: '3 में से 3 सितारे' })).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.confetti')).toBeHidden();
  });
});

test('my cards: 48 places, all locked at first, each saying how to earn it', async ({ page }) => {
  const errs = watchErrors(page);
  await toGames(page);
  await page.getByRole('button', { name: 'मेरे पत्ते · 0 / 48' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^मेरे पत्ते/ })).toBeVisible();
  await expect(page.locator('ul.cards > li')).toHaveCount(48);
  await expect(page.locator('ul.cards > li .locked')).toHaveCount(48);
  await expect(page.getByLabel('बंद, सबक़ पूरा कीजिए: रूक', { exact: true })).toBeVisible();
  await expect(page.getByLabel('बंद, खेलिए: तारे बटोरो', { exact: true })).toBeVisible();
  await expect(page.getByLabel('बंद, बॉस जीतिए: एंडगेम', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { level: 1, name: 'खेल का मैदान' })).toBeVisible();
  expect(errs).toEqual([]);
});

test('the rook lesson earns the rook card; it opens big, and Escape closes only the big view', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await fakeVoice(page);
  await page.goto('/');
  await onboard(page, 0);
  await expect(page.locator('#board [data-s=a1] i.wr')).toHaveCount(1, { timeout: 20_000 });
  for (const [a, b] of [['a1', 'a7'], ['a7', 'd7'], ['d7', 'd3'], ['d3', 'h3'], ['h3', 'h7']] as const) await move(page, a, b);
  await expect(page.locator('h1')).toContainText('सीख लिया', { timeout: 10_000 });
  await page.keyboard.press('Escape');
  await tab(page, 'सीखें').click();
  await page.getByRole('button', { name: /^खेल का मैदान/ }).click();
  await page.getByRole('button', { name: 'मेरे पत्ते · 1 / 48' }).click();
  await expect(page.locator('ul.cards > li .locked')).toHaveCount(47);
  await noOverflow(page);
  const card = page.getByRole('button', { name: /^रूक/ });
  await card.click();
  const big = page.getByRole('dialog', { name: 'रूक' });
  await expect(big).toBeVisible();
  await expect(big).toHaveAttribute('aria-modal', 'true');
  await page.keyboard.press('Escape');
  await expect(big).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: /^मेरे पत्ते/ })).toBeVisible();
  await expect(card).toBeFocused();
});
