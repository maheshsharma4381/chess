// Small look checks found in the full walk-through of 2026-12-26.
import { test, expect } from '@playwright/test';
import { fakeVoice, onboard, tab, openRow } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await fakeVoice(page);
  await page.goto('/');
  await onboard(page, 0);
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
});

test('the report counts sit on card tiles like "this week", number above the words', async ({ page }) => {
  await tab(page, 'मैं').click();
  await openRow(page, 'मेरी रिपोर्ट');
  const tile = page.locator('details dl div').first();
  await expect(tile).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const [dd, dt] = [(await tile.locator('dd').boundingBox())!, (await tile.locator('dt').boundingBox())!];
  expect(dd.y).toBeLessThan(dt.y);
});

test('the two Play tiles are the same height on a small phone', async ({ page }) => {
  await tab(page, 'खेलें').click();
  const [a, b] = [(await page.locator('.duo .tile').nth(0).boundingBox())!, (await page.locator('.duo .tile').nth(1).boundingBox())!];
  expect(Math.abs(a.height - b.height)).toBeLessThanOrEqual(1);
  // and the Puzzles tile's words fit in two lines
  const sub = page.locator('.duo .tile').nth(1).locator('span');
  expect((await sub.boundingBox())!.height).toBeLessThan(56);
});

test('an opening\'s code and length stay on one line next to a long name', async ({ page }) => {
  await page.evaluate(() => new Promise<void>((ok, no) => {
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => {
      const os = r.result.transaction('kv', 'readwrite').objectStore('kv'), p = os.get('profiles');
      p.onsuccess = () => { const key = `state:${p.result.current}`, q = os.get(key); q.onsuccess = () => { os.put({ ...q.result, start: 3 }, key).onsuccess = () => ok(); }; };
    };
    r.onerror = () => no(r.error);
  }));
  await page.reload(); // the explorer opens from stage 4 on
  await tab(page, 'सीखें').click();
  await page.getByRole('button', { name: /^ओपनिंग/ }).click();
  await page.locator('input').first().fill('italian');
  const small = page.locator('.list button small').filter({ hasText: /^C5\d · \d+$/ }).first();
  await expect(small).toBeVisible();
  const lines = await page.locator('.list button small').evaluateAll(els => els.map(e => e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight || '20')));
  expect(Math.max(...lines)).toBeLessThan(1.6);
});
