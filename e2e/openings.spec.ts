// Openings explorer (PRD 6.7): search by name, step through the line, learn or play from there.
import { test, expect } from '@playwright/test';
import { fakeVoice, noOverflow, piece, watchErrors, tab, onTab, onboard } from './helpers.ts';
import type { Page } from '@playwright/test';

test('search an opening, step through it, then learn it or play from there', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.goto('/');
  await onboard(page, 3);
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');

  await tab(page, 'सीखें').click();
  await page.getByRole('button', { name: /ओपनिंग/ }).click();
  await page.getByLabel('ओपनिंग ढूँढो').fill('italian game');
  await page.getByRole('button', { name: /^Italian Game/ }).first().click();
  await expect(page.locator('h1')).toHaveText('Italian Game');
  await page.getByRole('button', { name: 'पिछली चाल' }).click();
  await expect(page.getByRole('button', { name: 'महेश सर के साथ सीखो' })).toBeVisible();
  await page.getByRole('button', { name: 'यहाँ से खेलो' }).click();
  await piece(page, 'e4', 'wp');
  await page.keyboard.press('Escape');

  await onTab(page, 'सीखें');
  await page.getByRole('button', { name: /ओपनिंग/ }).click();
  await page.getByLabel('ओपनिंग ढूँढो').fill('zzzz');
  await expect(page.getByText('इस नाम की कोई ओपनिंग नहीं मिली।')).toBeVisible();
  expect(errs).toEqual([]);
});

test('the explorer waits until stage 4', async ({ page }) => {
  await fakeVoice(page);
  await page.goto('/');
  await onboard(page, 2);
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await tab(page, 'सीखें').click();
  await expect(page.getByRole('button', { name: /^खेल/ }).last()).toBeVisible();
  await expect(page.getByRole('button', { name: /^ओपनिंग/ })).toHaveCount(0);
});

// All openings, reply odds by level, and practice against real replies (spec 2026-12-29 opening explorer).
async function openings(page: Page) {
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await onboard(page, 3);
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await tab(page, 'सीखें').click();
  await page.getByRole('button', { name: /ओपनिंग/ }).click();
}
const panel = (page: Page) => page.getByRole('list', { name: 'आगे लोग क्या खेलते हैं' });

test('with the search empty every opening is listed; a family opens its lines; an opening shows what people play next', async ({ page }) => {
  const errs = watchErrors(page);
  await openings(page);
  await expect(page.getByRole('heading', { name: 'सबसे ज़्यादा खेली जाने वाली' })).toBeVisible();
  const all = page.getByRole('list', { name: 'सारी ओपनिंग (A–Z)' });
  expect(await all.getByRole('listitem').count()).toBeGreaterThan(100);
  await noOverflow(page);

  await all.getByRole('button', { name: /^Sicilian Defense/ }).click();
  await expect(page.locator('h1')).toHaveText('Sicilian Defense');
  await page.getByRole('button', { name: /^Sicilian Defense/ }).first().click();
  await expect(page.locator('h1')).toHaveText('Sicilian Defense');

  // After 1.e4 c5 most games go on with Nf3; every reply shows its share and, once checked, the engine's word.
  const rows = panel(page).getByRole('button');
  expect(await rows.count()).toBeGreaterThan(2);
  await expect(rows.first()).toHaveText(/^Nf3.*\d+%/);
  await expect(rows.first()).toContainText(/अच्छी|ठीक|कमज़ोर/, { timeout: 30_000 });
  await noOverflow(page);

  // A level of its own: the shares change.
  const before = await rows.first().textContent();
  await page.getByRole('button', { name: 'मज़बूत' }).click();
  await expect(page.getByRole('button', { name: 'मज़बूत' })).toHaveAttribute('aria-pressed', 'true');
  await expect(rows.first()).not.toHaveText(before!);

  // Tapping a reply plays it on the small board and lists the replies after it.
  await rows.first().click();
  await expect(page.getByRole('img', { name: /e4 c5 Nf3/ })).toBeVisible();
  expect(await rows.count()).toBeGreaterThan(1);
  expect(errs).toEqual([]);
});

test("practice an opening as black: the coach opens with the opening's own move", async ({ page }) => {
  const errs = watchErrors(page);
  await openings(page);
  await page.getByLabel('ओपनिंग ढूँढो').fill('sicilian defense');
  await page.getByRole('button', { name: /^Sicilian Defense/ }).first().click();
  await expect(page.getByRole('heading', { name: 'महेश सर के साथ अभ्यास' })).toBeVisible();
  await page.getByRole('button', { name: 'काले से' }).click();
  await piece(page, 'e4', 'wp');
  expect(errs).toEqual([]);
});
