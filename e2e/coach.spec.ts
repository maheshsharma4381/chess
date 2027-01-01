// The coach under the board (PRD 6.3): face, last words and four buttons that are always there.
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, move, piece, said, watchErrors, tab, onTab, onboard, freshGame, openRow, openSteps, noOverflow, resumeGame } from './helpers.ts';

/** Board, coach strip, buttons and (in a lesson) the lesson bar all on screen, the strip clear of the board. */
async function fits(page: Page, h: number) {
  const box = async (s: string) => (await page.locator(s).boundingBox())!;
  const parts = ['#stage', '#coach', '#tools'];
  if (await page.locator('#lessonbar').count()) parts.push('#lessonbar');
  for (const s of parts) {
    const r = await box(s);
    expect(r.y, `${s} top`).toBeGreaterThanOrEqual(0);
    expect(r.y + r.height, `${s} bottom`).toBeLessThanOrEqual(h);
  }
  // Above the board on an upright phone, below the near rank, or beside the board on a landscape one
  const near = await box('#board [data-s=e1]'), coach = await box('#coach'), stage = await box('#stage');
  expect(coach.y + coach.height <= stage.y || coach.y >= near.y + near.height || coach.x >= stage.x + stage.width, 'coach strip clear of the board').toBe(true);
}

/** Two parts of the screen do not cover each other. */
async function clear(page: Page, a: string, b: string) {
  const x = (await page.locator(a).boundingBox())!, y = (await page.locator(b).boundingBox())!;
  const apart = x.x + x.width <= y.x || y.x + y.width <= x.x || x.y + x.height <= y.y || y.y + y.height <= x.y;
  expect(apart, `${a} clear of ${b}`).toBe(true);
}

test('first open: the level path to the lesson board, hello spoken once', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.goto('/');
  const start = page.getByRole('button', { name: 'शुरू करें', exact: true });
  await expect(start).toBeVisible();
  await expect(page.locator('#main [role=img][aria-label="महेश सर"]')).toBeVisible();
  await start.click();
  const hellos = async () => (await said(page)).filter(x => /कंप्यूटर प्रोग्राम/.test(x)).length;
  await expect.poll(hellos).toBe(1);
  await page.getByRole('button', { name: /^नहीं, मुझे खेलना आता है/ }).click();
  await page.getByRole('button', { name: 'मुझे अपना स्तर पता है', exact: true }).click();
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

test('the lesson shows its goal and progress, and the Speak tip shows once', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/');
  await onboard(page);
  await piece(page, 'a1', 'wr');
  await expect(page.locator('#lessonbar h2')).toContainText('रूक');
  await expect(page.locator('#goal')).toHaveText('लक्ष्य: सारे काले प्यादे मारिए 0/3');
  await expect(page.locator('#lessonbar [role=progressbar]')).toHaveAttribute('aria-valuenow', '0');
  await fits(page, 640);
  const tip = page.locator('.tip');
  await expect(tip).toHaveText('कुछ भी पूछना हो तो यहाँ दबाइए');
  await clear(page, '.tip', '#cap');
  await move(page, 'a1', 'a7');
  await move(page, 'a7', 'd7');
  await expect(page.locator('#goal')).toHaveText(/ 1\/3$/);
  await expect(page.locator('#lessonbar [role=progressbar]')).toHaveAttribute('aria-valuenow', '1');
  // The first move already put the tip away for good
  await expect(tip).toHaveCount(0);

  // Back on the board later: no tip, and a landscape phone keeps the bar beside the board
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 740, height: 360 });
  await tab(page, 'सीखें').click();
  await page.locator('.steps2').getByRole('button', { name: /^रूक,/ }).click();
  await piece(page, 'a1', 'wr');
  await expect(page.locator('#goal')).toHaveText(/0\/3$/);
  await expect(tip).toHaveCount(0);
  await fits(page, 360);
  expect(errs.filter(e => !/favicon/.test(e))).toEqual([]);
});

test('the Speak tip goes away when tapped, and a free game has no lesson bar', async ({ page }) => {
  await fakeVoice(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await onboard(page);
  await piece(page, 'a1', 'wr');
  // The tip never hides the coach's words, and everything still fits
  await clear(page, '.tip', '#cap');
  await fits(page, 844);
  await page.setViewportSize({ width: 740, height: 360 });
  await clear(page, '.tip', '#cap');
  await fits(page, 360);
  await page.locator('.tip').click();
  await expect(page.locator('.tip')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await tab(page, 'खेलें').click();
  await freshGame(page);
  await piece(page, 'e2', 'wp');
  await expect(page.locator('#lessonbar')).toHaveCount(0);
  await expect(page.locator('.tip')).toHaveCount(0);
});

test('home is today\'s class', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await onboard(page);
  await piece(page, 'a1', 'wr');
  // The first lesson is the first class's learn step: its result offers the next step
  await expect(page.locator('#lessonbar h2')).toHaveText('रूक · सबक');
  for (const [a, b] of [['a1', 'a7'], ['a7', 'd7'], ['d7', 'd3'], ['d3', 'h3'], ['h3', 'h7']] as const) await move(page, a, b);
  await expect(page.locator('h1')).toContainText('सीख लिया', { timeout: 10_000 });
  // Someone who knows one piece plays a small game with it, not a whole one.
  await expect(page.getByRole('button', { name: 'आगे: तारे बटोरो', exact: true })).toBeVisible();
  await tab(page, 'आज').click();

  const main = page.locator('#main .main');
  await expect(main).toHaveCount(1);
  await expect(page.locator('.home-coach')).toContainText('रूक का सबक हो गया। अब: तारे बटोरो।');
  await expect(page.locator('.idea .dots')).toHaveAttribute('aria-label', '1 / 3 हो गए');
  // The steps are one tap away on a phone
  await expect(page.locator('.cls-steps')).toBeHidden();
  await openSteps(page);
  const rows = page.locator('.cls-steps li');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toHaveAttribute('data-st', 'done');
  await expect(rows.nth(0)).toContainText('हो गया');
  await expect(rows.nth(1).locator('button')).toHaveAttribute('aria-current', 'step');
  // A later step's number is readable: the light ink on the dark row
  await expect(rows.nth(2).locator('.pmark')).toHaveCSS('color', 'rgb(243, 247, 245)');
  await expect(main).toHaveText('आगे: तारे बटोरो');
  await expect(page.locator('#main')).not.toContainText('रेटिंग');
  // Where the learner is, and what comes next, is on Learn
  await tab(page, 'सीखें').click();
  await expect(page.locator('#stage-h')).toHaveText('मोहरों की चाल');
  await expect(page.locator('.stage .dots')).toHaveAttribute('aria-label', '6 में से 1 सबक हुए');
  await expect(page.locator('.nx h3')).toHaveText('बिशप');
  await tab(page, 'आज').click();
  await openSteps(page);

  // A row starts its own step
  await rows.nth(1).locator('button').click();
  await expect(page.locator('#board i.wr')).toHaveCount(1);
  await expect(page.locator('#board i.bp')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await onTab(page, 'आज');
  expect(errs).toEqual([]);
});

test('play has one main button and the strength sits in a chip', async ({ page }) => {
  await fakeVoice(page);
  await page.goto('/');
  await onboard(page);
  await piece(page, 'a1', 'wr');
  await page.keyboard.press('Escape');
  await tab(page, 'खेलें').click();
  await expect(page.locator('#main .main')).toHaveCount(1);
  const chip = page.locator('.chip');
  await expect(chip).toHaveText('आसान · बदलें');
  await expect(chip).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('button', { name: 'मुश्किल', exact: true })).toHaveCount(0);
  await chip.click();
  await page.getByRole('button', { name: 'मुश्किल', exact: true }).click();
  await expect(chip).toHaveText('मुश्किल · बदलें');
  // The no-help switch is folded away until asked for
  await expect(page.getByRole('switch', { name: /बिना मदद खेलो/ })).toBeHidden();
  await page.getByText('और विकल्प').click();
  await expect(page.getByRole('switch', { name: /बिना मदद खेलो/ })).toBeVisible();
  // The card promises the coach stops on mistakes only while it will
  await expect(page.locator('.play-txt p')).toHaveText('गलती होने पर सर रोककर समझाएँगे');
  await page.getByRole('switch', { name: /बिना मदद खेलो/ }).click();
  await expect(page.locator('.play-txt p')).toHaveText('पूरे पॉइंट, पर महेश सर गलती नहीं रोकेंगे');
  await page.getByRole('switch', { name: /बिना मदद खेलो/ }).click();
  await page.getByRole('button', { name: 'गेम शुरू करें', exact: true }).click();
  await piece(page, 'e2', 'wp');
  await page.keyboard.press('Escape');
  // With a saved game: continue is the main button, a new game sits beside it
  await tab(page, 'खेलें').click();
  await expect(page.locator('#main .main')).toHaveText('गेम जारी रखें');
  await expect(page.getByRole('button', { name: 'नया गेम', exact: true })).toBeVisible();
});

test('profile fits in about two screens and hides what is empty', async ({ page }) => {
  await fakeVoice(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await onboard(page);
  await piece(page, 'a1', 'wr');
  await page.keyboard.press('Escape');
  await tab(page, 'मैं').click();
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(1700);
  await expect(page.locator('summary', { hasText: 'पुराने गेम' })).toHaveCount(0);
  await expect(page.locator('summary', { hasText: 'गेम रेटिंग' })).toHaveCount(0);
  await expect(page.locator('summary', { hasText: 'पहेली रेटिंग' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'अगला बैज' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'इस हफ़्ते' })).toBeVisible();
  await expect(page.locator('.badges li').first()).toBeHidden();
  await openRow(page, 'सारे बैज');
  await expect(page.locator('.badges li')).toHaveCount(19);
  await expect(page.locator('.badges li').first()).toBeVisible();
  await openRow(page, 'मेरी रिपोर्ट');
  await expect(page.locator('#rep')).toContainText('इस हफ़्ते की चेस रिपोर्ट');
  await expect(page.getByRole('button', { name: 'सेटिंग' })).toBeVisible();
});

test('the coach sits beside the board with its words and the buttons', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/');
  await onboard(page);
  await piece(page, 'a1', 'wr');

  // On arrival: face, words and the buttons, with no tap first
  await expect(page.locator('#coach [role=img][aria-label="महेश सर"]')).toBeVisible();
  await expect(page.locator('#cap')).not.toBeEmpty();
  await expect(page.locator('#tools').getByRole('button', { name: 'वापस: आज', exact: true })).toBeVisible();
  await expect(page.locator('#tools').getByRole('button', { name: 'बोलिए', exact: true })).toBeVisible();

  // Home works with one tap
  await page.locator('#tools').getByRole('button', { name: 'वापस: आज', exact: true }).click();
  await expect(tab(page, 'आज')).toHaveAttribute('aria-current', 'page');

  // A free game on the 3D board fits a small phone
  await tab(page, 'खेलें').click();
  await freshGame(page);
  await expect(page.locator('html')).toHaveAttribute('data-board', '3d');
  await piece(page, 'e2', 'wp');
  await page.waitForTimeout(500);
  await fits(page, 640);

  // A long line stays within five lines and keeps the buttons on screen
  await page.locator('#cap').evaluate(el => { el.textContent = 'ये चाल अच्छी नहीं है, क्योंकि इसके बाद आपका घोड़ा बिना बचाव के रह जाता है और काला उसे ले सकता है। '.repeat(3); });
  const cap = (await page.locator('#cap').boundingBox())!;
  const line = await page.locator('#cap').evaluate(el => parseFloat(getComputedStyle(el).lineHeight));
  expect(cap.height).toBeLessThanOrEqual(line * 5 + 1);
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
  await page.locator('#tools').getByRole('button', { name: 'वापस: खेलें', exact: true }).click();
  await tab(page, 'मैं').click();
  await page.getByRole('button', { name: 'सेटिंग' }).click();
  await page.getByRole('button', { name: 'सीधा', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-board', 'flat');
  await resumeGame(page);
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
  await tab(page, 'खेलें').click();
  await freshGame(page);
  await piece(page, 'e2', 'wp');
  await page.waitForTimeout(500);
}

test('an upright phone gives the board its whole width', async ({ page }) => {
  await newGame(page, { width: 390, height: 844 });
  const box = async (sel: string) => (await page.locator(sel).boundingBox())!;
  for (const [width, height] of [[390, 844], [360, 740], [500, 925], [360, 640]] as const) {
    await page.setViewportSize({ width, height });
    const near = (await box('#board [data-s=h1]')), a1 = await box('#board [data-s=a1]');
    expect(near.x + near.width - a1.x, `near rank at ${width} x ${height}`).toBeGreaterThanOrEqual(width - 8);
    await fits(page, height); await noOverflow(page);
  }
  // Turned back a little less than on a computer: the far rank stays nearly as wide.
  await page.setViewportSize({ width: 390, height: 844 });
  const a8 = await box('#board [data-s=a8]'), h8 = await box('#board [data-s=h8]');
  expect(h8.x + h8.width - a8.x).toBeGreaterThanOrEqual(390 * 0.88);
  // The buttons sit at the bottom, under the thumb.
  const tools = await box('#tools');
  expect(844 - tools.y - tools.height).toBeLessThanOrEqual(20);
});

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

test('a small phone (360×640) sees the whole Start button on the first screen without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await fakeVoice(page);
  await page.goto('/');
  const go = page.getByRole('button', { name: 'शुरू करें' });
  await expect(go).toBeVisible();
  const b = (await go.boundingBox())!;
  expect(b.y + b.height, 'bottom of Start').toBeLessThanOrEqual(640);
  await noOverflow(page);
});
