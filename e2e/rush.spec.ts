// Puzzle Rush (PRD 6.6): a fixed puzzle file is served for every theme, so the test knows the answer.
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, move, piece, state, watchErrors, onboard, noOverflow, openPuzzles } from './helpers.ts';

const PUZZLE = [['test1', 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 1', 'a7a6 h5f7', 800]];

async function toRush(page: Page) {
  await fakeVoice(page);
  await page.route('**/puzzles/*.json', r => r.fulfill({ json: PUZZLE }));
  await page.goto('/');
  await onboard(page, 2);
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await openPuzzles(page);
}

/** The next puzzle is on the board and waiting for the learner. */
async function ready(page: Page) {
  await expect(page.locator('#arrow > *')).toHaveCount(0);
  await piece(page, 'a6', 'bp');
}

async function clear(page: Page, a: string, b: string) {
  const x = (await page.locator(a).boundingBox())!, y = (await page.locator(b).boundingBox())!;
  const apart = x.x + x.width <= y.x || y.x + y.width <= x.x || x.y + x.height <= y.y || y.y + y.height <= x.y;
  expect(apart, `${a} clear of ${b}`).toBe(true);
}

test('puzzle rush: start from Puzzles, clock and hearts on the board, three mistakes end it with a new record', async ({ page }) => {
  const errs = watchErrors(page);
  await toRush(page);
  const card = page.locator('.rush-card');
  await expect(card.getByRole('heading', { name: 'तेज़ पहेली' })).toBeVisible();
  await expect(card).not.toContainText('आपका रिकॉर्ड');
  await card.getByRole('button', { name: 'तेज़ पहेली शुरू करें' }).click();

  await ready(page);
  await expect(page.getByRole('timer')).toHaveText(/^(3:00|2:5\d)$/);
  await expect(page.locator('.rb-lives .on')).toHaveCount(3);
  await expect(page.getByRole('img', { name: 'बचे मौके: 3' })).toBeVisible();

  await move(page, 'h5', 'f7');
  await expect(page.locator('.rb-score')).toHaveText('हल कीं: 1');
  for (const n of [2, 1, 0]) {
    await ready(page);
    await move(page, 'd2', 'd3');
    await expect(page.locator('.rb-lives .on')).toHaveCount(n);
  }

  await expect(page.locator('h1')).toHaveText('नया रिकॉर्ड!', { timeout: 15_000 });
  await expect(page.locator('.rush-score strong')).toHaveText('1');
  await expect(page.getByText('पिछला रिकॉर्ड: 0')).toBeVisible();
  // The result screen is on the app's dark ground like every other screen, with the amber main button.
  const look = await page.evaluate(() => {
    const ground = (el: Element | null): string => {
      for (; el; el = el.parentElement) { const c = getComputedStyle(el).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)') return c; }
      return 'none';
    };
    return { hero: ground(document.querySelector('.hero')), main: getComputedStyle(document.querySelector('.hero .main')!).backgroundColor };
  });
  expect(look).toEqual({ hero: 'rgb(11, 36, 38)', main: 'rgb(245, 184, 61)' });
  const s = await state(page);
  expect(s.rush).toEqual({ best: 1, runs: 1 });
  expect(s.puzzles.rating).toBe(800);

  await page.getByRole('button', { name: 'पहेलियाँ', exact: true }).click();
  await expect(page.locator('.rush-card')).toContainText('आपका रिकॉर्ड: 1');
  expect(errs.filter(e => !/favicon|404/.test(e))).toEqual([]);
});

test('the rush bar fits a small phone and sits beside the board on a landscape phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await toRush(page);
  await page.getByRole('button', { name: 'तेज़ पहेली शुरू करें' }).click();
  await ready(page);
  await clear(page, '.rushbar', '#board');
  await clear(page, '.rushbar', '#cap');
  await noOverflow(page);
  const tools = (await page.locator('#tools').boundingBox())!;
  expect(tools.y + tools.height).toBeLessThanOrEqual(640);

  await page.setViewportSize({ width: 640, height: 360 });
  await clear(page, '.rushbar', '#board');
  await clear(page, '.rushbar', '#cap');
  await noOverflow(page);
});
