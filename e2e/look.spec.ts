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

test('the parent report counts sit on card tiles like "this week", number above the words', async ({ page }) => {
  await tab(page, 'प्रोफ़ाइल').click();
  await openRow(page, 'मम्मी');
  const tile = page.locator('details dl div').first();
  await expect(tile).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  const [dd, dt] = [(await tile.locator('dd').boundingBox())!, (await tile.locator('dt').boundingBox())!];
  expect(dd.y).toBeLessThan(dt.y);
});

test('the two Play tiles are the same height on a small phone', async ({ page }) => {
  await tab(page, 'खेलो').click();
  const [a, b] = [(await page.locator('.duo .tile').nth(0).boundingBox())!, (await page.locator('.duo .tile').nth(1).boundingBox())!];
  expect(Math.abs(a.height - b.height)).toBeLessThanOrEqual(1);
  // and the "My mistakes" words fit in two lines
  const sub = page.locator('.duo .tile').nth(1).locator('span');
  expect((await sub.boundingBox())!.height).toBeLessThan(56);
});

test('an opening\'s code and length stay on one line next to a long name', async ({ page }) => {
  await tab(page, 'सीखो').click();
  await page.locator('.tile').first().click();
  await page.locator('input').first().fill('italian');
  const small = page.locator('.list button small').filter({ hasText: /^C5\d · \d+$/ }).first();
  await expect(small).toBeVisible();
  const lines = await page.locator('.list button small').evaluateAll(els => els.map(e => e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight || '20')));
  expect(Math.max(...lines)).toBeLessThan(1.6);
});
