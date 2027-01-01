// The daily journey (spec 2026-12-30): the week, the envelope after the class, tomorrow's clue, and what was learnt.
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, move, noOverflow, onboard, piece, state, tab, watchErrors } from './helpers.ts';

/** Merge into the open profile's saved state and reload. */
async function patch(page: Page, x: object) {
  await page.evaluate(x => new Promise<void>((ok, no) => {
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => {
      const os = r.result.transaction('kv', 'readwrite').objectStore('kv'), p = os.get('profiles');
      p.onsuccess = () => {
        const key = `state:${p.result.current}`, q = os.get(key);
        q.onsuccess = () => { os.put({ ...q.result, ...x }, key).onsuccess = () => ok(); };
      };
    };
    r.onerror = () => no(r.error);
  }), x);
  await page.reload();
}

/** A middlegame learner on Home, on a small phone. */
async function home(page: Page) {
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await onboard(page, 2);
  await expect(page.locator('#board')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.idea')).toBeVisible();
}

test('finish the class, open the envelope, solve the famous mate, and see tomorrow', async ({ page }) => {
  const errs = watchErrors(page);
  await home(page);
  // Sealed at first, with the steps left; the main button is on screen without scrolling
  await expect(page.locator('.idea .env')).toHaveText('तोहफ़ा 5 कदम बाद खुलेगा');
  await expect(page.locator('#main button.main')).toBeInViewport({ ratio: 1 });
  expect(await page.locator('#main button.main').evaluate(e => e.getBoundingClientRect().bottom <= document.querySelector('nav.tabs')!.getBoundingClientRect().top)).toBe(true);
  await expect(page.locator('.wkdays li')).toHaveCount(7);
  await expect(page.locator('.clue')).toContainText('एक मोहरा जो हिलना चाहता है, पर हिल नहीं सकता।');
  await noOverflow(page);

  const d = await page.evaluate(() => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5));
  await patch(page, { cls: { id: 'fork', d, done: ['learn', 'ask', 'practice', 'game'] }, done: { fork: 3 }, tally: { theme: {}, lessonAt: { fork: Date.now() }, coachGames: 1 } });
  await expect(page.locator('.idea .env')).toHaveText('तोहफ़ा 1 कदम बाद खुलेगा');
  await page.locator('#main button.main').click();
  await page.getByRole('button', { name: 'क्लास पूरी करें', exact: true }).click();
  await expect(page.locator('.clue')).toContainText('हिल नहीं सकता');

  const env = page.getByRole('button', { name: 'लिफ़ाफ़ा खोलिए', exact: true });
  await env.click();
  await expect(page.locator('#gift-h')).toHaveText('400 साल पुरानी मात');
  await expect(page.locator('#gift-h')).toBeFocused();
  await noOverflow(page);
  await page.getByRole('button', { name: 'खेलिए', exact: true }).click();
  await expect(page.locator('#lessonbar h2')).toHaveText('400 साल पुरानी मात');
  await piece(page, 'h5', 'bn');
  await move(page, 'd3', 'g6');
  await expect(page.locator('h1')).toHaveText('400 साल पुरानी मात', { timeout: 20_000 });
  await expect(page.locator('#main')).toContainText('सही! किंग के पास जाने को एक भी घर नहीं बचा।');
  await page.getByRole('button', { name: 'आज पर वापस', exact: true }).click();
  await expect(page.locator('.gift')).toContainText('✓ हो गया');
  const s = await state(page);
  expect(s.gift).toEqual({ id: 'famous:greco', d, open: true, done: true });
  expect(s.gifts).toEqual(['famous:greco']);

  await tab(page, 'मैं').click();
  await expect(page.locator('.learnt')).toContainText(/आज.*फोर्क.*हो गया/);
  await noOverflow(page);
  expect(errs).toEqual([]);
});

test('an unopened envelope waits beside the next class; a challenge that cannot load says so and stays', async ({ page }) => {
  await home(page);
  await patch(page, { gift: { id: 'challenge:fork', d: 1 } });
  await page.route('**/puzzles/*.json', r => r.abort());
  await expect(page.locator('.gift')).toContainText('पिछली क्लास का लिफ़ाफ़ा');
  await page.getByRole('button', { name: 'लिफ़ाफ़ा खोलिए', exact: true }).click();
  await expect(page.locator('#gift-h')).toHaveText('कोच की चुनौती');
  await page.getByRole('button', { name: 'खेलिए', exact: true }).click();
  await expect(page.locator('.gift [role=alert]')).toContainText('यह अभी नहीं खुला।');
  await page.unroute('**/puzzles/*.json');
  await page.getByRole('button', { name: 'खेलिए', exact: true }).click();
  await expect(page.locator('#board')).toBeVisible();
});

test('a beginner gets star hunt with the piece just learnt', async ({ page }) => {
  await home(page);
  await patch(page, { start: 0, gift: { id: 'stars:r', d: 1, open: true } });
  await expect(page.locator('.gift')).toContainText('रूक से सारे तारे बटोरिए');
  await page.getByRole('button', { name: 'खेलिए', exact: true }).click();
  await expect(page.locator('#lessonbar h2')).toContainText('रूक');
});
