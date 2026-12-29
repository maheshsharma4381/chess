// The coach picks the next lessons from the learner's games (spec 2026-12-29 coach picks), with the real engine.
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, noOverflow, onboard, state, tab, watchErrors } from './helpers.ts';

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

test('the coach checks a finished game by itself and picks the lesson for its mistake, with the reason', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await onboard(page, 2);
  await expect(page.locator('#board')).toBeVisible();
  await page.keyboard.press('Escape');
  await tab(page, 'सीखें').click();
  // No game yet: the path, and what to do so that the coach can choose
  await expect(page.locator('.picks li')).toHaveText([/फोर्क/, /पिन.*रास्ते का अगला सबक/, /रास्ते का अगला सबक/]);
  await expect(page.locator('.picks')).toContainText('कोच से खेलिए।');
  await expect(page.locator('.perf')).toHaveCount(0);

  // A game that White lost to a mate in one, never opened in the review; no class begun
  await patch(page, {
    cls: undefined, skill: { opening: { moves: 10, slips: 4 }, middlegame: { moves: 10, slips: 1 } },
    games: [{ id: 'fool', date: 20000, at: Date.now(), pgn: '1. f3 e5 2. g4 Qh4#', side: 'w', opp: 1, result: 'b', attempts: [] }]
  });
  await tab(page, 'सीखें').click();
  const first = page.locator('.picks li').first();
  await expect(first).toContainText('आपके पिछले 1 जाँचे खेलों में से 1 में यही मुख्य कमी थी।', { timeout: 40_000 });
  expect((await state(page)).games[0].accuracy.w).toBeLessThan(100);
  await expect(page.locator('.picks')).toContainText('आपके पिछले 1 खेल जाँचकर चुने।');
  await expect(page.locator('.picks li').nth(1)).toContainText('ओपनिंग अभी आपका सबसे कमज़ोर हिस्सा है: 60% सही चालें।');
  await expect(page.locator('.perf .bar')).toHaveCount(3);
  await noOverflow(page);

  // Today's class is made from the first pick
  const title = await first.locator('strong').textContent();
  await tab(page, 'आज').click();
  await expect(page.locator('.idea h2')).toHaveText(title!);
  expect(errs).toEqual([]);
});
