// The coach picks the next lessons from the learner's games (spec 2026-12-29 coach picks), with the real engine.
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, noOverflow, onboard, openRow, state, tab, watchErrors } from './helpers.ts';
import { shownPicks } from '../src/core/picks.ts';
import { LESSONS } from '../src/core/lessons.ts';
import type { AppState } from '../src/core/types.ts';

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

test('the coach checks a finished game by itself and picks the lesson for its mistake', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await onboard(page, 2);
  await expect(page.locator('#board')).toBeVisible();
  await page.keyboard.press('Escape');
  await tab(page, 'सीखें').click();
  // No game yet: the next lesson is the first of the learner's own stage
  await expect(page.locator('.nx h3')).toHaveText('फोर्क');
  await expect(page.locator('.steps2 [aria-current=step] strong')).toHaveText('फोर्क');

  // A game that White lost to a mate in one, never opened in the review; no class begun
  await patch(page, {
    cls: undefined, skill: { opening: { moves: 10, slips: 4 }, middlegame: { moves: 10, slips: 1 } },
    games: [{ id: 'fool', date: 20000, at: Date.now(), pgn: '1. f3 e5 2. g4 Qh4#', side: 'w', opp: 1, result: 'b', attempts: [] }]
  });
  await tab(page, 'सीखें').click();
  // Checked by itself, with the page just open; the reasons are counted from that game
  await expect.poll(async () => (await state(page)).games[0].accuracy?.w ?? 100, { timeout: 40_000 }).toBeLessThan(100);
  const [first, second] = shownPicks(await state(page) as AppState);
  expect(first!.why).toMatchObject({ key: 'weak', n: 1, of: 1 });
  expect(second!.why).toEqual({ key: 'part', part: 'opening', pct: 60 });
  await noOverflow(page);

  // Today's class is made from the first pick
  const title = LESSONS[first!.id]!.text.hi.title;
  expect(title).not.toBe('फोर्क');
  await tab(page, 'आज').click();
  await expect(page.locator('.idea h2')).toHaveText(title!);
  // How each part of the game goes is on Me
  await tab(page, 'मैं').click();
  await openRow(page, 'कौन सा हिस्सा कितना मज़बूत');
  await expect(page.locator('details[open] .bar')).toHaveCount(3);
  await noOverflow(page);
  expect(errs).toEqual([]);
});
