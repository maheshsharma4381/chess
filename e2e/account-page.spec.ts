// मेरा खाता: password change, logging out the other phones, the phone's profiles and delete (spec 2026-12-28 account page).
import { test, expect, type Page } from '@playwright/test';
import { fakeCloud, fakeVoice, noOverflow, onboard, openRow, tab, watchErrors } from './helpers.ts';

const ADULT = 'मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।';
const card = (page: Page) => page.getByRole('heading', { name: 'अपना खाता' });

async function ready(page: Page) {
  await fakeVoice(page);
  await fakeCloud(page);
  await page.addInitScript(() => { localStorage.setItem('cloud-fake-noemail', '1'); });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await onboard(page);
  await expect(page.locator('#board .q')).toHaveCount(64);
  await page.keyboard.press('Escape');
  await tab(page, 'मैं').click();
}

async function login(page: Page, pw: string, mode: 'new' | 'in' = 'in') {
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await page.getByLabel(ADULT).check();
  if (mode === 'new') await page.getByRole('group', { name: 'लॉगिन या नया खाता' }).getByRole('button', { name: 'नया खाता', exact: true }).click();
  await page.getByLabel('ईमेल').fill('dad@test.local');
  if (mode === 'new') await page.getByRole('button', { name: 'आगे बढ़िए' }).click();
  await page.getByLabel('पासवर्ड', { exact: true }).fill(pw);
  if (mode === 'new') await page.getByLabel('पासवर्ड दोबारा').fill(pw);
  await page.getByRole('button', { name: mode === 'new' ? 'खाता बनाइए' : 'लॉगिन करें', exact: true }).click();
}

async function logoutKeep(page: Page) {
  await page.getByRole('button', { name: 'लॉगआउट' }).click();
  await page.getByRole('button', { name: 'हाँ, रहने दें' }).click();
  await expect(card(page)).toBeVisible();
}

const openAccount = async (page: Page) => {
  await page.getByRole('button', { name: 'मेरा खाता', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'मेरा खाता' })).toBeVisible();
};

test('मेरा खाता: change the password, and only the new one logs in after', async ({ page }) => {
  const errs = watchErrors(page);
  await ready(page);
  await login(page, 'goodpass1', 'new');
  await expect(page.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
  // The card stays short: delete lives on the account page now.
  await expect(page.getByRole('button', { name: 'मेरा खाता और सारा डेटा मिटाइए' })).toHaveCount(0);
  await openAccount(page);
  await expect(page.getByText('d•••@test.local')).toBeVisible();
  await noOverflow(page);

  const now = page.getByLabel('अभी का पासवर्ड'), next = page.getByLabel('नया पासवर्ड', { exact: true });
  const change = page.getByRole('button', { name: 'पासवर्ड बदलिए' });
  await expect(change).toBeDisabled();
  await now.fill('wrongpass1');
  await next.fill('newpass12');
  await change.click();
  await expect(page.getByRole('alert')).toHaveText('अभी का पासवर्ड सही नहीं है।');
  await now.fill('goodpass1');
  await next.fill('short');
  await change.click();
  await expect(page.getByRole('alert')).toHaveText('पासवर्ड कम से कम 8 अक्षर का रखिए।');
  await next.fill('goodpass1');
  await change.click();
  await expect(page.getByRole('alert')).toHaveText('नया पासवर्ड पुराने से अलग रखिए।');
  await page.getByRole('button', { name: 'पासवर्ड दिखाइए' }).click();
  await expect(next).toHaveAttribute('type', 'text');
  await next.fill('newpass12');
  await change.click();
  await expect(page.getByText('✓ पासवर्ड बदल गया। अगली बार नए पासवर्ड से लॉगिन कीजिए।')).toBeVisible();
  // Both boxes are emptied, so the passwords are not left on the screen.
  await expect(now).toHaveValue('');
  await expect(next).toHaveValue('');

  await tab(page, 'मैं').click();
  await logoutKeep(page);
  await login(page, 'goodpass1');
  await expect(page.getByRole('alert')).toHaveText('ईमेल या पासवर्ड सही नहीं है।');
  await page.getByLabel('पासवर्ड', { exact: true }).fill('newpass12');
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await expect(page.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
  expect(errs).toEqual([]);
});

test('मेरा खाता: log out the other phones, offline says so; the profiles show where they are saved', async ({ page }) => {
  const errs = watchErrors(page);
  await ready(page);
  await login(page, 'goodpass1', 'new');
  await openAccount(page);
  const list = page.getByRole('list', { name: 'इस फ़ोन की प्रोफ़ाइलें' });
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(list.getByText('✓ ऑनलाइन सेव')).toBeVisible();

  const others = page.getByRole('button', { name: 'बाकी सभी जगह से लॉगआउट कीजिए' });
  await page.evaluate(() => localStorage.setItem('cloud-fake-down', '1'));
  await others.click();
  await expect(page.getByText('अभी नहीं हो सका। इंटरनेट देखकर फिर कोशिश कीजिए।')).toBeVisible();
  await page.evaluate(() => localStorage.removeItem('cloud-fake-down'));
  await others.click();
  await expect(page.getByText('✓ बाकी सभी फ़ोन और ब्राउज़र से लॉगआउट हो गया।')).toBeVisible();
  // This phone stays logged in.
  await expect(page.getByText('d•••@test.local')).toBeVisible();

  // A second profile made on this phone is only here until the adult saves it online.
  await tab(page, 'मैं').click();
  await openRow(page, 'इस फ़ोन की प्रोफ़ाइलें');
  await page.getByRole('button', { name: 'नई प्रोफ़ाइल' }).click();
  await onboard(page);
  await expect(page.locator('#board .q')).toHaveCount(64);
  await page.keyboard.press('Escape');
  await tab(page, 'मैं').click();
  await openAccount(page);
  await expect(list.getByRole('listitem')).toHaveCount(2);
  const riya = list.getByRole('listitem').nth(1);
  await expect(riya.getByText('सिर्फ़ इस फ़ोन पर')).toBeVisible();
  await riya.getByRole('button', { name: 'ऑनलाइन सेव कीजिए' }).click();
  await expect(riya.getByText('✓ ऑनलाइन सेव')).toBeVisible();
  await noOverflow(page);
  expect(errs).toEqual([]);
});

test('मेरा खाता: delete asks once, then the card is back', async ({ page }) => {
  await ready(page);
  await login(page, 'goodpass1', 'new');
  await openAccount(page);
  await page.getByRole('button', { name: 'मेरा खाता और सारा डेटा मिटाइए' }).click();
  await expect(page.getByText(/हमेशा के लिए मिट जाएँगे/)).toBeVisible();
  await page.getByRole('button', { name: 'रहने दें' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'मेरा खाता' })).toBeVisible();
  await page.getByRole('button', { name: 'मेरा खाता और सारा डेटा मिटाइए' }).click();
  await page.getByRole('button', { name: 'हाँ, सब मिटाइए' }).click();
  await expect(card(page)).toBeVisible();
  await expect(page.getByText('आपका खाता मिट गया।')).toBeVisible();
});

test('login: "पासवर्ड भूल गए?" says how to change it, since email reset is not set up yet', async ({ page }) => {
  // Google is not set up on the server either: no button that would lead to an error page.
  await page.addInitScript(() => { localStorage.setItem('cloud-fake-nogoogle', '1'); localStorage.setItem('cloud-fake-noreset', '1'); });
  await ready(page);
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await expect(page.getByLabel('ईमेल')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Google से लॉगिन' })).toHaveCount(0);
  await expect(page.getByText('या', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'पासवर्ड भूल गए?' }).click();
  await expect(page.getByRole('status')).toContainText('अभी ईमेल से नया पासवर्ड भेजने की सुविधा नहीं है।');
  // Making a new account has no "forgot" button, and says to keep the password safe.
  await page.getByRole('group', { name: 'लॉगिन या नया खाता' }).getByRole('button', { name: 'नया खाता', exact: true }).click();
  await page.getByLabel(ADULT).check();
  await page.getByLabel('ईमेल').fill('dad@test.local');
  await page.getByRole('button', { name: 'आगे बढ़िए' }).click();
  await expect(page.getByText('पासवर्ड संभालकर रखिए। लॉगिन के बाद इसे "मेरा खाता" में बदल सकते हैं।')).toBeVisible();
  await expect(page.getByRole('button', { name: 'पासवर्ड भूल गए?' })).toHaveCount(0);
});

test('a forgotten password: a code by email, a new password, and only that one works after', async ({ page }) => {
  const errs = watchErrors(page);
  await ready(page);
  await login(page, 'goodpass1', 'new');
  await expect(page.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
  await logoutKeep(page);

  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await page.getByLabel('ईमेल').fill('dad@test.local');
  await page.getByRole('button', { name: 'पासवर्ड भूल गए?' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'नया पासवर्ड बनाइए' })).toBeVisible();
  // The email typed at the login is kept.
  await expect(page.getByLabel('ईमेल')).toHaveValue('dad@test.local');
  await page.evaluate(() => localStorage.setItem('cloud-fake-down', '1'));
  await page.getByRole('button', { name: 'ईमेल पर कोड भेजें' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.evaluate(() => localStorage.removeItem('cloud-fake-down'));
  await page.getByRole('button', { name: 'ईमेल पर कोड भेजें' }).click();
  await expect(page.getByRole('status')).toContainText('dad@test.local');
  await expect(page.getByLabel('कोड')).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('cloud-fake-mail-lang'))).toBe('hi');
  await noOverflow(page);

  const save = page.getByRole('button', { name: 'पासवर्ड बदलकर लॉगिन करें' });
  await page.getByLabel('कोड').fill('999999');
  await page.getByLabel('नया पासवर्ड', { exact: true }).fill('newpass12');
  await page.getByLabel('पासवर्ड दोबारा').fill('newpass13');
  await save.click();
  await expect(page.getByRole('alert')).toHaveText('दोनों पासवर्ड एक जैसे नहीं हैं।');
  await page.getByLabel('पासवर्ड दोबारा').fill('newpass12');
  await save.click();
  await expect(page.getByRole('alert')).toHaveText('कोड सही नहीं है। ईमेल फिर से देखिए।');
  await page.getByLabel('कोड').fill('123456');
  await save.click();
  await expect(page.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
  await logoutKeep(page);

  await login(page, 'goodpass1');
  await expect(page.getByRole('alert')).toHaveText('ईमेल या पासवर्ड सही नहीं है।');
  await page.getByLabel('पासवर्ड', { exact: true }).fill('newpass12');
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await expect(page.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
  expect(errs).toEqual([]);
});

test('the code for a new password is asked for in the chosen language', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('cloud-fake', '1'); localStorage.setItem('cloud-fake-noemail', '1'); });
  await page.goto('/');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await page.locator('#login-email').fill('dad@test.local');
  await page.getByRole('button', { name: /forgot/i }).click();
  await page.locator('.login-form .main').click();
  await expect(page.locator('#reset-code')).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('cloud-fake-mail-lang'))).toBe('en');
});
