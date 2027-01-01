// Login first on the Welcome screen, and the login page's tabs, eye and second password (spec 2026-12-29 login first).
import { test, expect, type Page } from '@playwright/test';
import { fakeCloud, fakeVoice, noOverflow, onboard, state, watchErrors } from './helpers.ts';

const SIGNUP = 'नया खाता बनाइए', LOGIN = 'लॉगिन करें';
const tabs = (page: Page) => page.getByRole('group', { name: 'लॉगिन या नया खाता' });
const ADULT = 'मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।';

async function open(page: Page, google = false) {
  await fakeVoice(page);
  await fakeCloud(page);
  await page.addInitScript(g => { localStorage.setItem('cloud-fake-noemail', '1'); if (!g) localStorage.setItem('cloud-fake-nogoogle', '1'); }, google);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
}

test('with a server, the Welcome leads with an account; a new account goes on to the test-or-level step', async ({ page }) => {
  const errs = watchErrors(page);
  await open(page);
  await expect(page.getByRole('button', { name: SIGNUP })).toBeVisible();
  const login = page.getByRole('button', { name: LOGIN, exact: true });
  await expect(login).toBeVisible();
  // Who the account is for is in the terms on the login page, not here.
  await expect(page.getByText(/घर के किसी बड़े के खाते/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'बिना खाते के शुरू करें' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'शुरू करें', exact: true })).toHaveCount(0);
  await noOverflow(page);
  await login.click();

  // "लॉगिन करें" opens the login tab; no bottom tabs while the profile is not set up.
  await expect(page.getByRole('heading', { level: 1, name: 'लॉगिन करें' })).toBeVisible();
  await expect(page.locator('nav.tabs')).toHaveCount(0);
  await expect(tabs(page).getByRole('button', { name: 'लॉगिन', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // Logging in with a password needs no 18+ tick: the account was made with one.
  await expect(page.getByLabel(ADULT)).toHaveCount(0);
  await expect(page.getByLabel('पासवर्ड दोबारा')).toHaveCount(0);
  await tabs(page).getByRole('button', { name: 'नया खाता', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'नया खाता बनाइए' })).toBeVisible();
  await page.getByRole('button', { name: 'नियम और शर्तें', exact: true }).click();
  await expect(page.getByText(/बच्चे घर के किसी बड़े के खाते से खेल सकते हैं/)).toBeVisible();
  await noOverflow(page);
  // Opening the terms does not tick the box; that stays the adult's own act.
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await page.getByRole('button', { name: 'पढ़ लिया, बंद कीजिए', exact: true }).click();

  // Step one is the email and the 18+ tick; the password comes after, and the email can still be changed.
  const next = page.getByRole('button', { name: 'आगे बढ़िए' });
  await expect(page.getByLabel('पासवर्ड', { exact: true })).toHaveCount(0);
  await page.getByLabel('ईमेल').fill('mom@test');
  await expect(next).toBeDisabled();
  await page.getByLabel(ADULT).check();
  await next.click();
  await expect(page.getByRole('alert')).toHaveText('ये ईमेल सही नहीं लग रहा।');
  await page.getByLabel('ईमेल').fill('dad@test.local');
  await next.click();
  await expect(page.getByLabel('पासवर्ड', { exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'बदलिए', exact: true }).click();
  await expect(page.getByLabel('ईमेल')).toHaveValue('dad@test.local');
  await page.getByLabel('ईमेल').fill('mom@test.local');
  await next.click();
  await page.getByLabel('पासवर्ड', { exact: true }).fill('goodpass1');
  await page.getByLabel('पासवर्ड दोबारा').fill('goodpass2');
  const make = page.getByRole('button', { name: 'खाता बनाइए' });
  await make.click();
  await expect(page.getByRole('alert')).toHaveText('दोनों पासवर्ड एक जैसे नहीं हैं।');
  // The eye shows both boxes, and says whether it is pressed.
  const eye = page.getByRole('button', { name: 'पासवर्ड दिखाइए' });
  await eye.click();
  await expect(eye).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('पासवर्ड', { exact: true })).toHaveAttribute('type', 'text');
  await expect(page.getByLabel('पासवर्ड दोबारा')).toHaveAttribute('type', 'text');
  await page.getByLabel('पासवर्ड दोबारा').fill('goodpass1');
  await make.click();

  // A new account has no ready profile: the welcome goes on, not back to its first step.
  await expect(page.getByText('क्या आप शतरंज में बिल्कुल नए हैं?')).toBeVisible();
  await expect(page.getByRole('button', { name: SIGNUP })).toHaveCount(0);
  await page.getByRole('button', { name: /^नहीं, मुझे खेलना आता है/ }).click();
  await page.getByRole('button', { name: 'मुझे अपना स्तर पता है', exact: true }).click();
  await page.locator('.opts button').first().click();
  await page.getByRole('button', { name: 'पहला सबक शुरू करें', exact: true }).click();
  await expect(page.locator('#board .q')).toHaveCount(64);
  expect(errs).toEqual([]);
});

test('"नया खाता बनाइए" opens the new-account tab; logged in, the Welcome shows the email and no account buttons', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: SIGNUP }).click();
  await expect(tabs(page).getByRole('button', { name: 'नया खाता', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('ईमेल').fill('mom@test.local');
  await page.getByLabel(ADULT).check();
  await page.getByRole('button', { name: 'आगे बढ़िए' }).click();
  await page.getByLabel('पासवर्ड', { exact: true }).fill('goodpass1');
  await page.getByLabel('पासवर्ड दोबारा').fill('goodpass1');
  await page.getByRole('button', { name: 'खाता बनाइए' }).click();
  await expect(page.getByText('क्या आप शतरंज में बिल्कुल नए हैं?')).toBeVisible();
  await page.getByRole('button', { name: 'वापस', exact: true }).click();
  await expect(page.getByRole('button', { name: 'शुरू करें', exact: true })).toBeVisible();
  await expect(page.getByText('✓ लॉगिन: m•••@test.local')).toBeVisible();
  await expect(page.getByRole('button', { name: SIGNUP })).toHaveCount(0);
});

test('without an account: the small link leads to the usual welcome', async ({ page }) => {
  await open(page);
  await onboard(page);
  await expect(page.locator('#board .q')).toHaveCount(64);
});

test('a returning adult on a new phone: login from the Welcome brings the progress back', async ({ browser }) => {
  const one = await browser.newContext();
  const a = await one.newPage();
  await open(a, true);
  await onboard(a);
  await expect(a.locator('#board .q')).toHaveCount(64);
  await a.keyboard.press('Escape');
  await a.locator('nav.tabs button').last().click();
  await a.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await a.getByLabel(ADULT).check();
  await a.getByRole('button', { name: 'Google से लॉगिन' }).click();
  await expect(a.getByText(/^✓ ऑनलाइन सेव है/)).toBeVisible();
  const xp = (await state(a)).xp;

  const two = await browser.newContext({ storageState: await one.storageState() });
  const b = await two.newPage();
  await fakeVoice(b);
  await b.setViewportSize({ width: 360, height: 740 });
  await b.goto('/');
  await b.getByRole('button', { name: LOGIN, exact: true }).click();
  await b.getByLabel(ADULT).check();
  await b.getByRole('button', { name: 'Google से लॉगिन' }).click();
  await expect(b.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
  expect((await state(b)).xp).toBe(xp);
  await one.close(); await two.close();
});

test('the first screen plays a game, stops at the slip and gives the reason in the chosen language', async ({ page }) => {
  await open(page);
  const say = page.locator('.demo .bubble .on'), knight = (sq: string) => page.locator(`.demo-board i.wn[data-s=${sq}]`);
  await expect(say).toContainText('h4 पर आपका घोड़ा', { timeout: 15_000 });
  await expect(knight('h4')).toHaveCount(1);
  await page.getByRole('button', { name: 'रोकिए', exact: true }).click();
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(say).toContainText('your knight on h4');
  // Paused, it stays; played again, the slip is taken back.
  await page.waitForTimeout(7000);
  await expect(say).toContainText('your knight on h4');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(knight('h4')).toHaveCount(0, { timeout: 15_000 });
});

test('the buttons wait for the server client, and never change under a finger', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>(r => { release = r; });
  await page.route(/\/fake-[^/]*\.js/, async r => { await held; await r.continue(); });
  await open(page);
  await expect(page.locator('.demo-board')).toBeVisible();
  await expect(page.getByRole('button', { name: 'शुरू करें' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: SIGNUP })).toHaveCount(0);
  // Slow or offline: after two seconds the same buttons show, and the way in without an account works.
  await expect(page.getByRole('button', { name: SIGNUP })).toBeVisible();
  const at = await page.getByRole('button', { name: SIGNUP }).boundingBox();
  release();
  await page.waitForTimeout(500);
  expect(await page.getByRole('button', { name: SIGNUP }).boundingBox()).toEqual(at);
  await onboard(page);
  await expect(page.locator('#board .q')).toHaveCount(64);
});

test('every way in shows without scrolling, on small phones and on a computer', async ({ page }) => {
  await open(page);
  for (const [width, height] of [[360, 640], [360, 740], [412, 915], [1100, 700], [1440, 820]] as const) {
    await page.setViewportSize({ width, height });
    for (const lang of ['हिंदी', 'English']) {
      await page.getByRole('button', { name: lang, exact: true }).click();
      await noOverflow(page);
      const link = page.getByRole('button', { name: lang === 'हिंदी' ? 'बिना खाते के शुरू करें' : 'Start without an account' });
      const box = (await link.boundingBox())!;
      expect(box.y + box.height, `${width}x${height} ${lang}`).toBeLessThanOrEqual(height);
    }
  }
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('the demo stands still at the reason', async ({ page }) => {
    await open(page);
    await expect(page.locator('.demo .bubble .on')).toContainText('h4 पर आपका घोड़ा');
    await expect(page.getByRole('button', { name: 'चलाइए', exact: true })).toBeVisible();
  });
});
