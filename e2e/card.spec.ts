// The weekly coach card: the student sends it from Profile, the coach opens the link and sees the class (spec: coach card).
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, onboard, rename, openRow, state, watchErrors } from './helpers.ts';

/** Onboard a student called Aarav and return the WhatsApp link's decoded text from "Send to your coach". */
async function studentCard(page: Page): Promise<string> {
  await fakeVoice(page);
  await page.goto('/');
  await onboard(page);
  await page.keyboard.press('Escape');
  await rename(page, 'Aarav');
  await openRow(page, 'कोच को भेजें');
  const href = await page.locator('details', { hasText: 'कोच को भेजें' }).locator('a[href^="https://wa.me/?text="]').getAttribute('href');
  return decodeURIComponent(href!.slice('https://wa.me/?text='.length));
}

test('the student sends a card with no name in it', async ({ page }) => {
  const errs = watchErrors(page);
  const text = await studentCard(page);
  expect(text).toContain('https://maheshsharma4381.github.io/chess/#card=1.');
  expect(text).not.toContain('Aarav');
  await expect(page.getByText('कार्ड में नाम, फ़ोन नंबर, उम्र या आवाज़ नहीं जाती।')).toBeVisible();
  expect((await state(page)).cardId).toMatch(/^[A-Za-z0-9_-]{8}$/);
  expect(errs).toEqual([]);
});
