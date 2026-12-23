// The light 3D board (on by default) and its flat option: taps and drags must land on the right square.
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, move, piece, noOverflow, watchErrors, tab } from './helpers.ts';

const centre = async (page: Page, sq: string) => {
  const r = (await page.locator(`#board [data-s=${sq}]`).boundingBox())!;
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};

async function drag(page: Page, from: string, to: string | { x: number; y: number }) {
  const a = await centre(page, from), b = typeof to === 'string' ? await centre(page, to) : to;
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
}

/** The squares that a tap at their middle or near any side would miss. */
const missed = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#board .q')].filter(q => {
  const r = q.getBoundingClientRect();
  return [[.5, .5], [.5, .15], [.5, .85], [.2, .5], [.8, .5]].some(([x, y]) => document.elementFromPoint(r.x + r.width * x!, r.y + r.height * y!)?.closest('.q') !== q);
}).map(q => q.dataset.s));

test('drag and tap on the 3D board and the flat board', async ({ page }) => {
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

  // The lesson card's mini board leaves room for the puzzle card on a narrow phone
  expect((await page.locator('.hero .mini').boundingBox())!.width).toBeLessThanOrEqual(200);

  await tab(page, 'खेलो').click();
  await page.getByRole('button', { name: 'नया गेम' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-board', '3d');
  await expect(page.locator('#plane')).toHaveCSS('transform', /matrix3d/);
  await piece(page, 'e2', 'wp');
  await page.waitForTimeout(800);
  await noOverflow(page);
  expect(await missed(page)).toEqual([]);
  await page.setViewportSize({ width: 1100, height: 760 });
  expect(await missed(page)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 740 });

  // Drop outside the board: the knight stays, and the mic does not open
  await drag(page, 'g1', { x: 5, y: 600 });
  await piece(page, 'g1', 'wn');
  await expect(page.locator('#tools')).toBeHidden();

  await drag(page, 'e2', 'e4');
  await piece(page, 'e4', 'wp');

  // After the coach replies, from the edge rank
  await expect(page.locator('#board .q.last i[class^=b]')).toHaveCount(1, { timeout: 30_000 });
  await expect(async () => {
    await drag(page, 'b1', 'c3');
    await expect(page.locator('#board [data-s=c3] i.wn')).toHaveCount(1, { timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  await expect(page.locator('#board .q.last i[class^=b]')).toHaveCount(1, { timeout: 30_000 });
  await noOverflow(page);

  await page.keyboard.press('Escape');
  await tab(page, 'प्रोफ़ाइल').click();
  await page.getByRole('button', { name: 'सेटिंग' }).click();
  await expect(page.getByRole('group', { name: 'चाल की आवाज़' })).toBeVisible();
  await page.getByRole('button', { name: 'सीधा', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-board', 'flat');
  await noOverflow(page);

  await tab(page, 'होम').click();
  await page.getByRole('button', { name: /गेम जारी रखो/ }).click();
  await expect(page.locator('#plane')).toHaveCSS('transform', 'none');
  await move(page, 'a2', 'a3');
  await piece(page, 'a3', 'wp');
  await noOverflow(page);
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});
