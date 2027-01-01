// Today's class on Home (spec 2026-12-27 coaching room): one idea, its steps in order, one main button.
import { test, expect, type Page } from '@playwright/test';
import { starLevel, starNext } from '../src/core/fun/stars.ts';
import { fakeVoice, move, noOverflow, piece, state, onboard, watchErrors } from './helpers.ts';

/**
 * A puzzle file whose every puzzle is the same one-move answer: White plays Ra1-a2 and leaves the back rank, and Black
 * mates with Rd8-d1. The class game of a fork lesson starts from one of them, so that game is one move too.
 */
const MATE = '3r3k/6pp/8/8/8/8/5PPP/R5K1 w - - 0 1';
const FORKS = Array.from({ length: 12 }, (_, i) => [`t${i}`, MATE, 'a1a2 d8d1', 800 + i]);

/** First open, then back Home from the first lesson. */
async function start(page: Page) {
  await fakeVoice(page);
  await page.goto('/');
  await onboard(page);
  await piece(page, 'a1', 'wr');
  await page.keyboard.press('Escape');
  await expect(page.locator('.idea')).toBeVisible();
}

/** Put a class into the current profile and reload. */
async function seedClass(page: Page, cls: object, extra: object = {}) {
  await page.evaluate(([cls, extra]) => new Promise<void>((ok, no) => {
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => {
      const os = r.result.transaction('kv', 'readwrite').objectStore('kv'), p = os.get('profiles');
      p.onsuccess = () => {
        const key = `state:${p.result.current}`, q = os.get(key);
        q.onsuccess = () => { os.put({ ...q.result, cls, slips: [], ...extra }, key).onsuccess = () => ok(); };
      };
      p.onerror = () => no(p.error);
    };
    r.onerror = () => no(r.error);
  }), [cls, extra] as const);
  await page.reload();
}

const mainButton = (page: Page) => page.locator('#main button.main');

/** Wait for the opponent's Ra2, then mate. */
async function mate(page: Page) {
  await piece(page, 'd8', 'br');
  await piece(page, 'a2', 'wr');
  await expect(page.locator('#board [data-s=a1] i')).toHaveCount(0);
  await move(page, 'd8', 'd1');
}

test('a fresh learner sees today\'s class with one main button', async ({ page }) => {
  const errs = watchErrors(page);
  await start(page);
  await expect(page.locator('.idea')).toContainText('आज की क्लास');
  await expect(page.locator('.idea h2')).toHaveText('रूक');
  // The rook lesson has no puzzle theme and no line: learn, the game, then the wrap.
  expect(await page.locator('.cls-steps li').evaluateAll(els => els.map(e => (e as HTMLElement).dataset.kind))).toEqual(['learn', 'game', 'wrap']);
  await expect(page.locator('.cls-steps li[data-st=now]')).toHaveAttribute('data-kind', 'learn');
  await expect(mainButton(page)).toHaveCount(1);
  await expect(mainButton(page)).toHaveText('क्लास शुरू करें');
  expect(errs).toEqual([]);
});

test('a full class moves step by step', async ({ page }) => {
  test.setTimeout(180_000);
  const errs = watchErrors(page);
  await page.route('**/puzzles/fork.json', r => r.fulfill({ json: FORKS }));
  await start(page);
  await seedClass(page, { id: 'fork', d: 0, done: ['learn'] }, { start: 2 });
  expect(await page.locator('.cls-steps li').evaluateAll(els => els.map(e => (e as HTMLElement).dataset.kind))).toEqual(['learn', 'ask', 'practice', 'game', 'wrap']);
  await expect(page.locator('.idea .dots')).toHaveAttribute('aria-label', /1 \/ 5/);

  // You tell me: four positions, then the result offers practice
  await expect(mainButton(page)).toHaveText('आगे: आप चाल बताइए');
  await mainButton(page).click();
  await expect(page.locator('#lessonbar h2')).toHaveText('फोर्क · आप चाल बताइए');
  for (let i = 0; i < 4; i++) await mate(page);
  await expect(page.locator('h1')).toHaveText('हो गया!', { timeout: 20_000 });
  await expect(page.locator('.tag')).toContainText('4 में से 4');
  expect((await state(page)).cls.ask).toBe(4);
  await expect(page.getByRole('button', { name: 'क्लास पर वापस', exact: true })).toBeVisible();

  // Practice: six puzzles
  await page.getByRole('button', { name: 'आगे: अभ्यास', exact: true }).click();
  await expect(page.locator('#lessonbar h2')).toHaveText('फोर्क · अभ्यास');
  for (let i = 0; i < 6; i++) await mate(page);
  await expect(page.locator('h1')).toHaveText('हो गया!', { timeout: 20_000 });

  // The game: from a fork puzzle's position, mate in one
  await page.getByRole('button', { name: 'आगे: महेश सर से खेल', exact: true }).click();
  await piece(page, 'd8', 'br');
  await move(page, 'd8', 'd1');
  await expect(page.locator('h1')).toHaveText('आप जीत गए', { timeout: 20_000 });
  const s = await state(page);
  expect(s.cls.done).toEqual(['learn', 'ask', 'practice', 'game']);
  expect(s.cls.gameId).toBeTruthy();

  // The wrap: no slip in that game, the homework, then the class is finished
  await page.getByRole('button', { name: 'आगे: सार और गृहकार्य', exact: true }).click();
  await expect(page.locator('#main')).toContainText('इस खेल में कोई बड़ी गलती नहीं मिली।');
  await expect(page.locator('#main')).toContainText('गृहकार्य: फोर्क की 3 पहेलियाँ');
  await page.getByRole('button', { name: 'क्लास पूरी करें', exact: true }).click();
  await expect(page.locator('.class-done')).toContainText('आज की क्लास पूरी');
  await expect(page.locator('.hw')).toContainText('गृहकार्य: फोर्क की 3 पहेलियाँ');
  const end = await state(page);
  expect(end.cls.end).toBeGreaterThan(0);
  expect(end.hw).toEqual({ kind: 'puzzles', theme: 'fork', left: 3 });

  // Homework: three puzzles, then the card says it is done
  await page.locator('.hw').getByRole('button').click();
  for (let i = 0; i < 3; i++) await mate(page);
  await expect(page.locator('h1')).toHaveText('हो गया!', { timeout: 20_000 });
  expect((await state(page)).hw.left).toBe(0);
  await page.getByRole('button', { name: 'होम', exact: true }).click();
  await expect(page.locator('.hw')).toContainText('गृहकार्य हो गया');
  expect(errs).toEqual([]);
});

test('class steps pass on when puzzles cannot load', async ({ page }) => {
  await page.route('**/puzzles/*.json', r => r.abort());
  await start(page);
  await seedClass(page, { id: 'fork', d: 0, done: ['learn'] }, { start: 2 });
  await expect(mainButton(page)).toHaveText('आगे: आप चाल बताइए');
  await mainButton(page).click();
  await expect(page.locator('[role=status].note')).toContainText('पहेलियाँ अभी नहीं खुलीं');
  // It promises nothing the app does not do: the skipped steps do not come back in the next class
  await expect(page.locator('[role=status].note')).not.toContainText('अगली क्लास');
  await expect(page.locator('.cls-steps li[data-st=now]')).toHaveAttribute('data-kind', 'game');
  await expect(mainButton(page)).toHaveText('आगे: महेश सर से खेल');
  // The game starts from the normal position when its puzzle cannot load
  await mainButton(page).click();
  await piece(page, 'e2', 'wp');
});

test('open homework still shows the next day, beside the new class', async ({ page }) => {
  await start(page);
  // Yesterday's fork class is finished and its homework is not done yet
  await seedClass(page, { id: 'fork', d: 1, done: ['learn', 'ask', 'practice', 'game', 'wrap'], end: 1 }, { hw: { kind: 'puzzles', theme: 'fork', left: 3 } });
  await expect(page.locator('.idea h2')).not.toHaveText('फोर्क');
  await expect(page.locator('.hw')).toContainText('गृहकार्य: फोर्क की 3 पहेलियाँ');
  await expect(page.locator('.hw').getByRole('button')).toBeVisible();
});

test('a beginner goes from the rook to a small game with it, and on to the bishop the same day', async ({ page }) => {
  const errs = watchErrors(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await start(page);
  await seedClass(page, { id: 'rook', d: 99999, done: ['learn'] }, { done: { rook: 3 } });
  await expect(page.locator('.home-coach')).toContainText('रूक का सबक हो गया। अब: तारे बटोरो।');
  await mainButton(page).click();
  const L = starLevel('r', 1);
  for (let at = L.from, left = [...L.stars]; left.length;) {
    const to = starNext('r', at, left, L.rocks)!;
    await move(page, at, to);
    at = to; left = left.filter(x => x !== to);
  }
  await page.getByRole('button', { name: 'आगे: सार और गृहकार्य', exact: true }).click({ timeout: 20_000 });
  await expect(page.locator('#main')).toContainText('रूक सीधी लाइनों में चलता है');
  await expect(page.locator('#main')).not.toContainText('इस खेल में कोई बड़ी गलती नहीं');
  await page.getByRole('button', { name: 'क्लास पूरी करें', exact: true }).click();
  await expect(page.locator('.class-done')).toBeVisible();
  await expect(page.locator('#main')).not.toContainText('और खेलें');
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/beginner-done.png', fullPage: true });
  await page.getByRole('button', { name: 'अगला सबक: बिशप', exact: true }).click();
  await expect(page.locator('#lessonbar h2')).toHaveText('बिशप · सबक');
  expect((await state(page)).cls).toMatchObject({ id: 'bishop', done: [] });
  expect(errs).toEqual([]);
});
