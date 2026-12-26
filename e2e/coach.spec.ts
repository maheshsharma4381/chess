// The coach under the board (PRD 6.3): face, last words and four buttons that are always there.
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, move, piece, said, watchErrors, tab, onboard } from './helpers.ts';

/** Board, coach strip and buttons all on screen, the strip below the near rank. */
async function fits(page: Page, h: number) {
  const box = async (s: string) => (await page.locator(s).boundingBox())!;
  for (const s of ['#stage', '#coach', '#tools']) {
    const r = await box(s);
    expect(r.y, `${s} top`).toBeGreaterThanOrEqual(0);
    expect(r.y + r.height, `${s} bottom`).toBeLessThanOrEqual(h);
  }
  // Below the near rank, or beside the board on a landscape phone
  const near = await box('#board [data-s=e1]'), coach = await box('#coach'), stage = await box('#stage');
  expect(coach.y >= near.y + near.height || coach.x >= stage.x + stage.width, 'coach strip clear of the board').toBe(true);
}

test('first open: two steps to the lesson board, hello spoken once', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.goto('/');
  const start = page.getByRole('button', { name: 'शुरू करें', exact: true });
  await expect(start).toBeVisible();
  await expect(page.locator('#main [role=img][aria-label="कोच"]')).toBeVisible();
  await start.click();
  const hellos = async () => (await said(page)).filter(x => /कंप्यूटर प्रोग्राम/.test(x)).length;
  await expect.poll(hellos).toBe(1);
  const first = page.getByRole('button', { name: 'पहला सबक शुरू करें', exact: true });
  await expect(first).toBeDisabled();
  await page.locator('.opts button').first().click();
  await expect(page.locator('.opts button').first()).toHaveAttribute('aria-pressed', 'true');
  await first.click();
  await piece(page, 'a1', 'wr');
  await expect.poll(async () => (await said(page)).join(' ')).toContain('ये रूक है');
  expect(await hellos()).toBe(1);
  expect(errs.filter(e => !/favicon/.test(e))).toEqual([]);
});

test('the coach sits under the board with its words and the buttons', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/');
  await onboard(page);
  await piece(page, 'a1', 'wr');

  // On arrival: face, words and the buttons, with no tap first
  await expect(page.locator('#coach [role=img][aria-label="कोच"]')).toBeVisible();
  await expect(page.locator('#cap')).not.toBeEmpty();
  await expect(page.locator('#tools').getByRole('button', { name: 'वापस: होम', exact: true })).toBeVisible();
  await expect(page.locator('#tools').getByRole('button', { name: 'बोलिए', exact: true })).toBeVisible();

  // Home works with one tap
  await page.locator('#tools').getByRole('button', { name: 'वापस: होम', exact: true }).click();
  await expect(tab(page, 'होम')).toHaveAttribute('aria-current', 'page');

  // A free game on the 3D board fits a small phone
  await tab(page, 'खेलो').click();
  await page.getByRole('button', { name: 'नया गेम' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-board', '3d');
  await piece(page, 'e2', 'wp');
  await page.waitForTimeout(500);
  await fits(page, 640);

  // A long line stays within three lines and keeps the buttons on screen
  await page.locator('#cap').evaluate(el => { el.textContent = 'ये चाल अच्छी नहीं है, क्योंकि इसके बाद आपका घोड़ा बिना बचाव के रह जाता है और काला उसे ले सकता है। '.repeat(3); });
  const cap = (await page.locator('#cap').boundingBox())!;
  const line = await page.locator('#cap').evaluate(el => parseFloat(getComputedStyle(el).lineHeight));
  expect(cap.height).toBeLessThanOrEqual(line * 3 + 1);
  await fits(page, 640);

  // A tap outside the board does not start listening; Speak does
  await page.mouse.click(4, 4);
  await page.waitForTimeout(200);
  await expect(page.locator('#game')).not.toHaveAttribute('data-s', 'hear');
  await page.evaluate(() => { (window as unknown as { nextHeard: string }).nextHeard = 'मेरे लिए खतरा क्या है'; });
  const n = (await said(page)).length;
  await page.locator('#tools').getByRole('button', { name: 'बोलिए', exact: true }).click();
  await expect.poll(async () => (await said(page)).length, { timeout: 20_000 }).toBeGreaterThan(n);

  // The flat board fits too
  await page.locator('#tools').getByRole('button', { name: 'वापस: खेलो', exact: true }).click();
  await tab(page, 'प्रोफ़ाइल').click();
  await page.getByRole('button', { name: 'सेटिंग' }).click();
  await page.getByRole('button', { name: 'सीधा', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-board', 'flat');
  await tab(page, 'होम').click();
  await page.getByRole('button', { name: /गेम जारी रखो/ }).click();
  await piece(page, 'e1', 'wk');
  await fits(page, 640);
  expect(errs).toEqual([]);
});

async function newGame(page: Page, size: { width: number; height: number }, refuse = false) {
  await fakeVoice(page, { refuse });
  await page.setViewportSize(size);
  await page.goto('/');
  await onboard(page);
  await piece(page, 'a1', 'wr');
  await page.keyboard.press('Escape');
  await tab(page, 'खेलो').click();
  await page.getByRole('button', { name: 'नया गेम' }).click();
  await piece(page, 'e2', 'wp');
  await page.waitForTimeout(500);
}

test('a landscape phone keeps a usable board, with the coach beside it', async ({ page }) => {
  await newGame(page, { width: 740, height: 360 });
  await fits(page, 360);
  expect((await page.locator('#stage').boundingBox())!.width, 'board width').toBeGreaterThanOrEqual(250);
});

test('the four buttons keep their words inside them on a small phone', async ({ page }) => {
  await newGame(page, { width: 360, height: 640 });
  await move(page, 'e2', 'e4');
  await expect(page.locator('#tools').getByRole('button', { name: 'चाल वापस' })).toBeVisible({ timeout: 20_000 });
  // The longest words these buttons can carry, in either language
  for (const words of [['गेम रिव्यू', 'इशारा', 'चाल वापस', 'बोलिए'], ['Game review', 'Hint', 'Take back', 'Speak']]) {
    await page.locator('#tools button').evaluateAll((bs, w) => bs.forEach((b, i) => { b.lastChild!.textContent = w[i]!; }), words);
    const spill = await page.locator('#tools button').evaluateAll(bs => bs.filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.textContent));
    expect(spill, words.join(', ')).toEqual([]);
    await fits(page, 640);
  }
});

test('Space after a mouse click on a button listens, and does not press the button again', async ({ page }) => {
  await newGame(page, { width: 360, height: 640 });
  await page.locator('#tools').getByRole('button', { name: 'इशारा' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { listens: number }).listens)).toBe(0);
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => (window as unknown as { listens: number }).listens)).toBe(1);
});

test('a refused microphone turns Speak into Type and opens the text box, ready to type', async ({ page }) => {
  await newGame(page, { width: 360, height: 640 }, true);
  await page.locator('#tools').getByRole('button', { name: 'बोलिए', exact: true }).click();
  await expect(page.locator('#txt')).toBeFocused();
  await expect(page.locator('#tools').getByRole('button', { name: 'लिखिए', exact: true })).toBeVisible();
});
