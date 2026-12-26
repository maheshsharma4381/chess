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

/** Drags from a square towards another without releasing: the piece drawn must stay within a quarter square of the pointer. */
async function follows(page: Page, from: string, to: string) {
  const a = await centre(page, from), b = await centre(page, to), sq = (await page.locator(`#board [data-s=${from}]`).boundingBox())!.width;
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  for (let i = 1; i <= 4; i++) {
    const x = a.x + (b.x - a.x) * i / 4, y = a.y + (b.y - a.y) * i / 4;
    await page.mouse.move(x, y, { steps: 3 });
    await expect(page.locator('#ghost')).not.toHaveCSS('background-image', 'none');
    const r = (await page.locator('#ghost').boundingBox())!;
    expect(Math.hypot(r.x + r.width / 2 - x, r.y + r.height / 2 - y), `piece from pointer, step ${i}`).toBeLessThanOrEqual(sq / 4);
  }
  await page.mouse.up();
  await expect(page.locator('#ghost')).toHaveCount(0);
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
  await follows(page, 'a2', 'a7');
  await piece(page, 'a2', 'wp');
  await expect(page.locator('#board [data-s=a2] i')).toBeVisible();
  await page.setViewportSize({ width: 360, height: 740 });

  await follows(page, 'h2', 'h7');

  // A tap on the tip of a far-rank piece, above the board, does not open the microphone
  const far = (await page.locator('#board [data-s=e8]').boundingBox())!;
  await page.mouse.click(far.x + far.width / 2, far.y - 3);
  await expect(page.locator('#game')).not.toHaveAttribute('data-s', 'hear');

  // Drop outside the board: the knight stays, and the mic does not open
  await drag(page, 'g1', { x: 5, y: 600 });
  await piece(page, 'g1', 'wn');
  await expect(page.locator('#game')).not.toHaveAttribute('data-s', 'hear');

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

test('a second finger or a palm does not take over a drag', async ({ page }) => {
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
  await page.getByRole('button', { name: 'नया गेम' }).click();
  await piece(page, 'e2', 'wp');
  await page.waitForTimeout(800);
  const d2 = await centre(page, 'd2'), d4 = await centre(page, 'd4'), e2 = await centre(page, 'e2'), e4 = await centre(page, 'e4');
  // Touch pointers: id 1 is the child's finger, id 2 a palm that lands on the e-pawn and slides to e4.
  const send = (type: string, id: number, p: { x: number; y: number }, primary: boolean) => page.evaluate(([type, id, x, y, primary]) => {
    const o = { bubbles: true, cancelable: true, composed: true, pointerId: id as number, pointerType: 'touch', isPrimary: primary as boolean, button: type === 'pointermove' ? -1 : 0, clientX: x as number, clientY: y as number };
    const at = document.elementFromPoint(x as number, y as number) ?? document.body;
    at.dispatchEvent(new PointerEvent(type as string, o));
  }, [type, id, p.x, p.y, primary] as const);
  await send('pointerdown', 1, d2, true);
  await send('pointermove', 1, { x: d2.x, y: d2.y - 20 }, true);
  await send('pointerdown', 2, e2, false);
  await send('pointermove', 2, e4, false);
  await send('pointerup', 2, e4, false);
  await expect(page.locator('#ghost')).toHaveCount(1); // the finger's drag is still on
  await send('pointermove', 1, d4, true);
  await send('pointerup', 1, d4, true);
  await piece(page, 'd4', 'wp');
  await piece(page, 'e2', 'wp');
  await expect(page.locator('#board [data-s=e4] i')).toHaveCount(0);
  await expect(page.locator('#ghost')).toHaveCount(0);
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});

for (const motion of ['no-preference', 'reduce'] as const) test(`press feedback, reduced motion: ${motion}`, async ({ page }) => {
  await fakeVoice(page);
  await page.emulateMedia({ reducedMotion: motion });
  await page.goto('/');
  const next = page.getByRole('button', { name: 'आगे' });
  await next.hover();
  await page.mouse.down();
  if (motion === 'reduce') await expect(next).toHaveCSS('transform', 'none');
  else await expect(next).not.toHaveCSS('transform', 'none');
  await page.mouse.up();
});
