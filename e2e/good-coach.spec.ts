// What a good coach also does (spec 2027-01-01 good coach): asks what you were thinking, tests a stage, notices a habit.
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, noOverflow, onboard, said, state, tab, watchErrors, openRow, toStage } from './helpers.ts';
import { LEVELS } from '../src/core/levels.ts';

const one = (cp: number, ...pv: string[]) => ({ cp, pv });
const START = [one(20, 'e2e4'), one(10, 'd2d4')], AFTER_F3 = [one(200, 'e7e5', 'g1f3'), one(90, 'd7d5')], AFTER_E5 = [one(-200, 'e2e3', 'd8h4'), one(-220, 'd2d4')];
/** The learner let the queen mate. */
const MATED = { id: 'mated', date: 20000, pgn: '1. f3 e5 2. g4 Qh4#', side: 'w', opp: 1, result: 'b', attempts: [], evals: [START, AFTER_F3, AFTER_E5, [{ mate: 1, pv: ['d8h4'] }, one(300, 'e5e4')], null] };
/** The coach took 2.g4 back, and the learner played 2.e3. */
const TAKEN = { id: 'taken', date: 20000, pgn: '1. f3 e5 2. e3', side: 'w', opp: 1, result: 'b',
  attempts: [{ ply: 2, uci: 'g2g4', san: 'g4', after: [{ mate: 1, pv: ['d8h4'] }] }], evals: [START, AFTER_F3, AFTER_E5, [one(200, 'd7d5')]] };

async function open(page: Page, patch: object) {
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await onboard(page, 2);
  await expect(page.locator('#board i').first()).toBeAttached({ timeout: 20_000 });
  await page.keyboard.press('Escape');
  await expect(page.locator('nav.tabs')).toBeVisible();
  await page.evaluate(patch => new Promise<void>((ok, no) => {
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => {
      const os = r.result.transaction('kv', 'readwrite').objectStore('kv'), p = os.get('profiles');
      p.onsuccess = () => { const key = `state:${p.result.current}`, q = os.get(key); q.onsuccess = () => { os.put({ ...q.result, ...patch }, key).onsuccess = () => ok(); }; };
    };
    r.onerror = () => no(r.error);
  }), patch);
  await page.reload();
}
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
const caption = (page: Page) => page.locator('.coach .caption');
async function review(page: Page) {
  await tab(page, 'मैं').click();
  await openRow(page, 'पुराने गेम');
  await page.locator('.games button').first().click();
  await button(page, 'रिव्यू शुरू करें').click();
}
const Q = 'ये चाल चलते समय आप क्या सोच रहे थे?';

test('at a mistake the coach asks first, then answers from the position', async ({ page }) => {
  const errs = watchErrors(page);
  await open(page, { games: [MATED] });
  await review(page);
  for (let i = 0; i < 6 && !(await caption(page).textContent())?.includes(Q); i++) await button(page, 'अगली चाल').click();
  await expect(caption(page)).toHaveText(Q);
  await expect.poll(async () => (await said(page)).some(x => x.includes(Q))).toBe(true);
  // Every answer is on the phone's screen, above the tab bar.
  const top = (await page.locator('nav.tabs').boundingBox())!.y;
  for (const b of await page.locator('.think button').all()) { const box = (await b.boundingBox())!; expect(box.y + box.height).toBeLessThanOrEqual(top); }
  // Nothing gives the reason away before the answer.
  await expect(button(page, 'बेहतर चाल')).toHaveCount(0);
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/think-q.png', fullPage: true });
  await button(page, 'हमला करना था').click();
  await expect(caption(page)).not.toHaveText(Q);
  await expect(page.locator('.coach .now')).toContainText('आपने कहा: हमला करना था');
  await expect(caption(page)).toContainText('हमला नहीं बना');
  await page.screenshot({ path: 'test-results/think-a.png', fullPage: true });
  await button(page, 'बेहतर चाल').click();
  await expect(caption(page)).not.toContainText('हमला नहीं बना');
  expect(Object.values((await state(page)).games[0].thoughts)).toEqual(['attack']);
  expect(errs).toEqual([]);
});

test('the learner answers in their own words, typed or spoken, and can say they were misunderstood', async ({ page }) => {
  const errs = watchErrors(page);
  await open(page, { games: [MATED] });
  await review(page);
  for (let i = 0; i < 6 && !(await caption(page).textContent())?.includes(Q); i++) await button(page, 'अगली चाल').click();
  const box = page.getByRole('textbox', { name: 'या अपने शब्दों में बताइए' }), top = (await page.locator('nav.tabs').boundingBox())!.y, at = (await box.boundingBox())!;
  expect(at.y + at.height).toBeLessThanOrEqual(top);
  const write = async (words: string) => { await box.fill(words); await button(page, 'भेजें').click(); };
  // Not understood: it says so, and the answers stay.
  await write('केला');
  await expect(caption(page)).toContainText('समझ नहीं पाया');
  await expect(page.locator('.think button')).not.toHaveCount(0);
  // Something more important than chess.
  await write('वो मुझे मारते हैं');
  await expect(caption(page)).toContainText('1098');
  await write('मुझे रानी पर हमला करना था');
  await expect(page.locator('.coach .now')).toContainText('आपने कहा: मुझे रानी पर हमला करना था');
  await expect(page.locator('.coach .now')).toContainText('मैंने समझा: हमला करना था');
  await expect(caption(page)).toContainText('क्वीन पर कोई हमला नहीं');
  await page.screenshot({ path: 'test-results/own-words.png', fullPage: true });
  await button(page, 'मेरा मतलब ये नहीं था').click();
  await expect(caption(page)).toHaveText(Q);
  // By voice. Only the kind of answer is saved, never the words.
  await page.evaluate(() => { (window as unknown as { nextHeard: string }).nextHeard = 'मैंने देखा ही नहीं'; });
  await button(page, 'बोलकर जवाब दें').click();
  await expect(page.locator('.coach .now')).toContainText('मैंने देखा ही नहीं');
  const games = (await state(page)).games;
  expect(Object.values(games[0].thoughts)).toEqual(['missed']);
  expect(JSON.stringify(games)).not.toContain('देखा ही');
  await noOverflow(page);
  expect(errs).toEqual([]);
});

test.describe('on a phone with the keyboard open', () => {
  test.use({ hasTouch: true, isMobile: true });
  test('the box for own words is never covered', async ({ page }) => {
    await open(page, { games: [MATED] });
    await review(page);
    const box = page.locator('.think input');
    for (let i = 0; i < 6 && !(await box.count()); i++) await button(page, 'अगली चाल').click();
    const reachable = () => box.evaluate(e => { const r = e.getBoundingClientRect(); return [r.top + 3, r.bottom - 3].every(y => document.elementFromPoint(r.x + 20, y) === e); });
    for (const [width, height] of [[320, 568], [360, 640], [393, 780]] as const) {
      await page.setViewportSize({ width, height });
      // The question shown afresh at this size.
      await button(page, 'पिछली चाल').evaluate((b: HTMLElement) => { scrollTo(0, 0); b.click(); });
      await button(page, 'अगली चाल').evaluate((b: HTMLElement) => b.click());
      await expect.poll(reachable, { message: `${width}x${height}` }).toBe(true);
      // The keyboard takes the lower part of the screen.
      await box.tap();
      await page.setViewportSize({ width, height: height - 290 });
      await expect.poll(reachable, { message: `${width}x${height} with the keyboard` }).toBe(true);
      await box.blur();
      await expect(page.locator('nav.tabs')).toBeVisible();
    }
    // Sending by touch works although the tab bar comes back after it.
    await box.fill('जल्दी में चल दिया'); await button(page, 'भेजें').tap();
    await expect(page.locator('.coach .now')).toContainText('मैंने समझा: जल्दी में चल दिया');
  });
});

test('a move the coach took back is part of the walk, and the question can be put off', async ({ page }) => {
  await open(page, { games: [TAKEN] });
  await review(page);
  const now = page.locator('.coach .now');
  for (let i = 0; i < 6 && !(await now.textContent())?.includes('पहली कोशिश'); i++) {
    if (await button(page, 'अभी नहीं').count()) await button(page, 'अभी नहीं').click();
    await button(page, 'अगली चाल').click();
  }
  await expect(now).toContainText('पहली कोशिश: g4');
  await expect(caption(page)).toHaveText(Q);
  await button(page, 'अभी नहीं').click();
  await expect(caption(page)).not.toHaveText(Q);
  await expect(button(page, 'बेहतर चाल')).toBeVisible();
  await button(page, 'अगली चाल').click();
  await expect(now).toContainText('e3');
  await expect(now).not.toContainText('पहली कोशिश');
  expect((await state(page)).games[0].thoughts).toBeUndefined();
});

const DONE = Object.fromEntries(LEVELS[2]!.map(id => [id, 2]));

test('a finished stage is tested: not passed gives lessons to go over, and it can be taken again', async ({ page }) => {
  await open(page, { done: DONE });
  const card = page.getByRole('region', { name: 'पड़ाव 3 का टेस्ट' });
  await expect(card).toContainText('पड़ाव 3 के सबक पूरे हुए');
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/exam-home.png', fullPage: true });
  await card.getByRole('button', { name: 'टेस्ट दीजिए' }).click();
  await expect(page.locator('#lessonbar h2')).toHaveText('पड़ाव 3 का टेस्ट');
  for (let i = 0; i < 6; i++) {
    await expect(page.locator('#lessonbar')).toContainText(`${i}/6`);
    if (i === 1) await page.screenshot({ path: 'test-results/exam-board.png' });
    await button(page, 'पता नहीं').click();
  }
  await expect(page.getByRole('heading', { name: 'थोड़ी और तैयारी' })).toBeVisible();
  await expect(page.locator('.hero .row button')).not.toHaveCount(2);
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/exam-fail.png', fullPage: true });
  await button(page, 'टेस्ट फिर से दीजिए').click();
  await expect(page.locator('#lessonbar')).toContainText('0/6');
  expect((await state(page)).exams[3].best).toBe(0);
});

test('a passed stage says so on Learn, the card is gone, and a habit is shown on Me', async ({ page }) => {
  await open(page, { done: DONE, exams: { 3: { best: 5, at: 1 } }, games: [{ ...MATED, thoughts: { 0: 'hurry', 2: 'hurry' } }, { ...TAKEN, thoughts: { 0: 'hurry', 2: 'missed' } }] });
  await expect(page.locator('.home-top')).toBeVisible();
  await expect(page.locator('.exam')).toHaveCount(0);
  await tab(page, 'सीखें').click();
  await toStage(page, 3);
  await expect(page.locator('.stage')).toContainText('टेस्ट पास');
  await noOverflow(page);
  await tab(page, 'मैं').click();
  const habit = page.getByRole('region', { name: 'आपकी सोचने की आदत' });
  await expect(habit).toContainText('पिछली 4 गलतियों में से 3 में');
  await expect(habit).toContainText('दो पल रुकिए');
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/habit.png', fullPage: true });
});

test('a deep lesson starts from its position and tells why for each move', async ({ page }) => {
  await open(page, {});
  await tab(page, 'सीखें').click();
  await toStage(page, 7);
  await page.screenshot({ path: 'test-results/stage7.png', fullPage: true });
  await page.locator('.steps2').getByRole('button', { name: /^किंग के घर पर वार/ }).click();
  await expect(page.locator('#lessonbar')).toContainText('0/8');
  await expect.poll(async () => (await said(page)).join(' ')).toContain('कोई घोड़ा नहीं है जो h7 को बचाए');
  await page.locator('#board [data-s=d3]').click();
  await page.locator('#board [data-s=h7]').click();
  await expect(page.locator('#lessonbar')).toContainText('1/8');
  await expect.poll(async () => (await said(page)).join(' ')).toContain('अब घोड़े से चेक');
  await page.screenshot({ path: 'test-results/deep.png' });
});
