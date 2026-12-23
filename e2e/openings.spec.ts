// Openings explorer (PRD 6.7): search by name, step through the line, learn or play from there.
import { test, expect } from '@playwright/test';
import { fakeVoice, piece, watchErrors, tab, onTab } from './helpers.ts';

test('search an opening, step through it, then learn it or play from there', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'आगे' }).click();
  await page.locator('.opts button').nth(2).click();
  await page.getByRole('button', { name: 'आगे' }).click();
  await page.getByRole('button', { name: /शुरू/ }).click();
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');

  await tab(page, 'सीखो').click();
  await page.getByRole('button', { name: /ओपनिंग/ }).click();
  await page.getByLabel('ओपनिंग ढूँढो').fill('italian game');
  await page.getByRole('button', { name: /^Italian Game/ }).first().click();
  await expect(page.locator('h1')).toHaveText('Italian Game');
  await page.getByRole('button', { name: 'पिछली चाल' }).click();
  await expect(page.getByRole('button', { name: 'कोच के साथ सीखो' })).toBeVisible();
  await page.getByRole('button', { name: 'यहाँ से खेलो' }).click();
  await piece(page, 'e4', 'wp');
  await page.keyboard.press('Escape');

  await onTab(page, 'सीखो');
  await page.getByRole('button', { name: /ओपनिंग/ }).click();
  await page.getByLabel('ओपनिंग ढूँढो').fill('zzzz');
  await expect(page.getByText('इस नाम की कोई ओपनिंग नहीं मिली।')).toBeVisible();
  expect(errs).toEqual([]);
});
