// The weekly coach card: the student sends it from Profile, the coach opens the link and sees the class (spec: coach card).
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, onboard, rename, openRow, state, watchErrors, noOverflow } from './helpers.ts';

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

const hashOf = (text: string) => { const link = text.match(/https:\/\/\S+#card=\S+/)![0]; return link.slice(link.indexOf('#')); };

/** A second, empty browser: the coach's. */
async function coachPage(page: Page): Promise<Page> {
  const ctx = await page.context().browser()!.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 360, height: 640 } });
  return ctx.newPage();
}

test('a coach opens a card link, names the student, and sees the class', async ({ page }) => {
  const hash = hashOf(await studentCard(page));
  const coach = await coachPage(page);
  const errs = watchErrors(coach);
  await coach.goto('/' + hash);
  await expect(coach.getByLabel('इस बच्चे का नाम लिखिए')).toBeVisible();
  await expect.poll(() => coach.evaluate(() => location.hash)).toBe('#class');
  await coach.getByLabel('इस बच्चे का नाम लिखिए').fill('<b>Very long name</b> extra');
  await coach.getByRole('button', { name: 'जोड़ें', exact: true }).click();
  const rows = coach.locator('.klass-row');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('<b>Very long name</b');
  await expect(coach.getByRole('heading', { name: 'मेरी कक्षा' })).toBeVisible();
  await noOverflow(coach);

  // The same link again, in the open tab: the card leaves the address bar again, is replaced, and the student is not added twice.
  await coach.evaluate(() => { document.querySelector('[role=status]')!.textContent = ''; });
  await coach.goto('/' + hash);
  await expect.poll(() => coach.evaluate(() => location.hash)).toBe('#class');
  await expect(coach.getByRole('status')).toContainText('का नया कार्ड जुड़ गया');
  await expect(rows).toHaveCount(1);

  // The student's page.
  await rows.first().click();
  await expect(coach.getByRole('heading', { name: '<b>Very long name</b' })).toBeVisible();
  await noOverflow(coach);
  expect(errs).toEqual([]);
});

/** The language in the class kept on the device. */
const savedLang = (page: Page) => page.evaluate(() => new Promise<string | undefined>((ok, no) => {
  const r = indexedDB.open('chess-coach', 1);
  r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('class'); q.onsuccess = () => { r.result.close(); ok(q.result?.lang); }; q.onerror = () => no(q.error); };
  r.onerror = () => no(r.error);
}));

test('the coach page switches language and keeps it', async ({ page }) => {
  const hash = hashOf(await studentCard(page));
  const coach = await coachPage(page);
  await coach.goto('/' + hash);
  await coach.getByLabel('इस बच्चे का नाम लिखिए').fill('Meera');
  await coach.getByRole('button', { name: 'जोड़ें', exact: true }).click();
  await coach.getByRole('button', { name: 'English', exact: true }).click();
  await expect(coach.getByRole('heading', { name: 'My class' })).toBeVisible();
  // The page changes at once and saves just after; a reload in between would bring the old language back.
  await expect.poll(() => savedLang(coach)).toBe('en');
  await coach.reload();
  await expect(coach.getByRole('heading', { name: 'My class' })).toBeVisible();
  await expect(coach.locator('.klass-row')).toHaveCount(1);
});

test('a bad link or a foreign backup changes nothing', async ({ page }) => {
  const coach = await coachPage(page);
  await coach.goto('/#card=1.xyz');
  await expect(coach.getByRole('status')).toHaveText('यह कार्ड पढ़ा नहीं जा सका।');
  await expect(coach.locator('.klass-row')).toHaveCount(0);
  await expect.poll(() => coach.evaluate(() => location.hash)).toBe('#class');
  await coach.locator('input[type=file]').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(coach.getByRole('status')).toHaveText('यह फ़ाइल इस कक्षा का बैकअप नहीं है।');
  await expect(coach.locator('.klass-row')).toHaveCount(0);
});

test('coach view on a browser that is also a student', async ({ page }) => {
  const hash = hashOf(await studentCard(page));
  const before = await state(page);
  await page.goto('/' + hash);
  await expect(page.getByLabel('इस बच्चे का नाम लिखिए')).toBeVisible();
  await page.getByLabel('इस बच्चे का नाम लिखिए').fill('Me');
  await page.getByRole('button', { name: 'जोड़ें', exact: true }).click();
  await expect(page.locator('.klass-row')).toHaveCount(1);
  await page.getByRole('button', { name: 'Chess Coach पर जाएँ' }).click();
  await expect(page.locator('nav.tabs')).toBeVisible();
  const after = await state(page);
  expect(after.ready).toBe(true);
  expect(after.cardId).toBe(before.cardId);
});
