// Login for adults, online save, logout and delete (spec 2026-12-27 login and coach), against the pretend server.
import { test, expect, type Page } from '@playwright/test';
import { fakeCloud, fakeVoice, noOverflow, onboard, openRow, secondPhone, state, tab, watchErrors } from './helpers.ts';

/** Change the current profile's saved state, then reload so the app reads it. */
async function patch(page: Page, xp: number, updated?: number) {
  await page.evaluate(([xp, updated]) => new Promise<void>((ok, no) => {
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => {
      const os = r.result.transaction('kv', 'readwrite').objectStore('kv'), p = os.get('profiles');
      p.onsuccess = () => {
        const k = `state:${p.result.current}`, q = os.get(k);
        q.onsuccess = () => { const w = os.put({ ...q.result, xp, ...(updated ? { updated } : {}) }, k); w.onsuccess = () => ok(); w.onerror = () => no(w.error); };
      };
    };
    r.onerror = () => no(r.error);
  }), [xp, updated] as const);
  await page.reload();
}

const profileList = (page: Page) => page.evaluate(() => new Promise<{ id: string; owner?: string }[]>(ok => {
  const r = indexedDB.open('chess-coach', 1);
  r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('profiles'); q.onsuccess = () => ok(q.result.list); };
}));

async function ready(page: Page) {
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await onboard(page);
  await expect(page.locator('#board .q')).toHaveCount(64);
  await page.keyboard.press('Escape');
  await tab(page, 'मैं').click();
}

const card = (page: Page) => page.getByRole('heading', { name: 'अपना खाता' });

test('no server in the build: no account card', async ({ page }) => {
  await ready(page);
  await expect(page.getByRole('heading', { name: 'इस हफ़्ते' })).toBeVisible();
  await expect(card(page)).toHaveCount(0);
});

test('while email codes are off: a new account by email and password, then the same password logs in again', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeCloud(page);
  await page.addInitScript(() => { localStorage.setItem('cloud-fake-noemail', '1'); });
  await ready(page);
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Google से लॉगिन' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'ईमेल पर कोड भेजें' })).toHaveCount(0);
  await noOverflow(page);

  // A new account: too short a password says so, before anything is sent.
  await page.getByRole('group', { name: 'लॉगिन या नया खाता' }).getByRole('button', { name: 'नया खाता', exact: true }).click();
  await page.getByLabel('ईमेल').fill('dad@test.local');
  const next = page.getByRole('button', { name: 'आगे बढ़िए' });
  await expect(next).toBeDisabled();
  await page.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();
  await next.click();
  await expect(page.getByText('पासवर्ड संभालकर रखिए। लॉगिन के बाद इसे "मेरा खाता" में बदल सकते हैं।')).toBeVisible();
  await page.getByLabel('पासवर्ड', { exact: true }).fill('short');
  await page.getByLabel('पासवर्ड दोबारा').fill('short');
  const make = page.getByRole('button', { name: 'खाता बनाइए' });
  await make.click();
  await expect(page.getByRole('alert')).toHaveText('पासवर्ड कम से कम 8 अक्षर का रखिए।');
  // The password can be shown, to check it before making the account.
  await page.getByRole('button', { name: 'पासवर्ड दिखाइए' }).click();
  await expect(page.getByLabel('पासवर्ड', { exact: true })).toHaveAttribute('type', 'text');
  await page.getByLabel('पासवर्ड', { exact: true }).fill('goodpass1');
  await page.getByLabel('पासवर्ड दोबारा').fill('goodpass1');
  await make.click();
  await expect(page.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
  await expect(page.getByText('d•••@test.local')).toBeVisible();
  expect((await profileList(page))[0]!.owner).toBe('u:dad@test.local');

  await page.getByRole('button', { name: 'लॉगआउट' }).click();
  await page.getByRole('button', { name: 'हाँ, रहने दें' }).click();
  await expect(card(page)).toBeVisible();

  // The same email again as new says to log in; a wrong password says so; the right one logs in.
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await page.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();
  await page.getByRole('group', { name: 'लॉगिन या नया खाता' }).getByRole('button', { name: 'नया खाता', exact: true }).click();
  await page.getByLabel('ईमेल').fill('dad@test.local');
  await page.getByRole('button', { name: 'आगे बढ़िए' }).click();
  await page.getByLabel('पासवर्ड', { exact: true }).fill('otherpass1');
  await page.getByLabel('पासवर्ड दोबारा').fill('otherpass1');
  await page.getByRole('button', { name: 'खाता बनाइए' }).click();
  await expect(page.getByRole('alert')).toHaveText('इस ईमेल से खाता पहले से है। लॉगिन कीजिए।');
  await page.getByRole('group', { name: 'लॉगिन या नया खाता' }).getByRole('button', { name: 'लॉगिन', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('ईमेल या पासवर्ड सही नहीं है।');
  await page.getByLabel('पासवर्ड', { exact: true }).fill('goodpass1');
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await expect(page.getByText('d•••@test.local')).toBeVisible();
  expect(errs).toEqual([]);
});

test('a server that wants the email confirmed first says where to look, and makes no login', async ({ page }) => {
  await fakeCloud(page);
  await page.addInitScript(() => { localStorage.setItem('cloud-fake-noemail', '1'); localStorage.setItem('cloud-fake-confirm', '1'); });
  await ready(page);
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await page.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();
  await page.getByRole('group', { name: 'लॉगिन या नया खाता' }).getByRole('button', { name: 'नया खाता', exact: true }).click();
  await page.getByLabel('ईमेल').fill('dad@test.local');
  await page.getByRole('button', { name: 'आगे बढ़िए' }).click();
  await page.getByLabel('पासवर्ड', { exact: true }).fill('goodpass1');
  await page.getByLabel('पासवर्ड दोबारा').fill('goodpass1');
  await page.getByRole('button', { name: 'खाता बनाइए' }).click();
  await expect(page.getByText('dad@test.local पर भेजा गया लिंक खोलकर खाता पक्का कीजिए, फिर लॉगिन कीजिए।')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'लॉगिन करें' })).toBeVisible();
});

test('log in with Google and by email code, log out, delete', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeCloud(page);
  await ready(page);
  await expect(card(page)).toBeVisible();
  await noOverflow(page);

  // Both ways in wait for the 18+ tick.
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'लॉगिन करें' })).toBeVisible();
  const googleBtn = page.getByRole('button', { name: 'Google से लॉगिन' });
  await expect(googleBtn).toBeDisabled();
  await page.getByLabel('ईमेल').fill('mum@test.local');
  await expect(page.getByRole('button', { name: 'ईमेल पर कोड भेजें' })).toBeDisabled();
  await page.getByRole('button', { name: 'नियम और शर्तें', exact: true }).click();
  await expect(page.getByText('आपकी आवाज़ कभी सेव नहीं होती।')).toBeVisible();
  await noOverflow(page);
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await page.getByRole('button', { name: 'पढ़ लिया, बंद कीजिए', exact: true }).click();
  await page.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();
  await googleBtn.click();

  await expect(page.getByRole('heading', { name: 'खाता', exact: true })).toBeVisible();
  await expect(page.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
  await expect(page.getByText('g•••@test.local')).toBeVisible();
  await expect(page.getByText(/^✓ ऑनलाइन सेव है/)).toBeVisible();
  expect((await profileList(page))[0]!.owner).toBe('u:google@test.local');
  await noOverflow(page);

  // Logout asks whether the profiles stay; by default they do.
  await page.getByRole('button', { name: 'लॉगआउट' }).click();
  await expect(page.getByText('इस फ़ोन पर प्रोफ़ाइल रहने दें?')).toBeVisible();
  await page.getByRole('button', { name: 'हाँ, रहने दें' }).click();
  await expect(card(page)).toBeVisible();
  await expect(page.getByText('लॉगआउट हो गया।')).toBeVisible();
  expect(await profileList(page)).toHaveLength(1);

  // The email code: a wrong one says so, the right one logs in.
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await page.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();
  await page.getByLabel('ईमेल').fill('mum@test.local');
  await page.getByRole('button', { name: 'ईमेल पर कोड भेजें' }).click();
  await expect(page.getByText('mum@test.local पर 6 अंकों का कोड भेजा है।')).toBeVisible();
  await page.getByLabel('कोड').fill('000000');
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('कोड सही नहीं है। ईमेल फिर से देखिए।');
  await page.getByLabel('कोड').fill('123456');
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await expect(page.getByText('m•••@test.local')).toBeVisible();
  // The profile is still the Google account's: it is not saved to this one.
  expect((await profileList(page))[0]!.owner).toBe('u:google@test.local');

  // Delete (on मेरा खाता) asks once, then the card is back and the profile is a plain local one.
  await page.getByRole('button', { name: 'मेरा खाता', exact: true }).click();
  await page.getByRole('button', { name: 'मेरा खाता और सारा डेटा मिटाइए' }).click();
  await expect(page.getByText(/हमेशा के लिए मिट जाएँगे/)).toBeVisible();
  await page.getByRole('button', { name: 'हाँ, सब मिटाइए' }).click();
  await expect(card(page)).toBeVisible();
  await expect(page.getByText('आपका खाता मिट गया।')).toBeVisible();
  // Only the deleted account's mark goes: this profile was saved by the Google account, so it keeps that mark
  // and can never be uploaded to whoever logs in next.
  expect((await profileList(page))[0]!.owner).toBe('u:google@test.local');
  expect(errs).toEqual([]);
});

test('a new phone: logging in brings the progress back and drops the empty starter profile', async ({ browser }) => {
  const one = await browser.newContext();
  const a = await one.newPage();
  await fakeCloud(a);
  await ready(a);
  await patch(a, 40);
  await tab(a, 'मैं').click();
  await a.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await a.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();
  await a.getByRole('button', { name: 'Google से लॉगिन' }).click();
  await expect(a.getByText(/^✓ ऑनलाइन सेव है/)).toBeVisible();

  // Same pretend server (its localStorage), but nothing in IndexedDB: a new phone.
  const two = await browser.newContext({ storageState: await one.storageState() });
  const b = await two.newPage();
  await fakeVoice(b);
  await b.setViewportSize({ width: 360, height: 740 });
  await b.goto('/');
  await b.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await b.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();
  await b.getByRole('button', { name: 'Google से लॉगिन' }).click();
  await expect(b.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
  expect((await state(b)).xp).toBe(40);
  expect(await profileList(b)).toHaveLength(1);
  await one.close(); await two.close();
});

test('a phone opened the next day takes the newer progress from the other phone, and never pushes its old copy', async ({ browser }) => {
  const ctx = await browser.newContext();
  const a = await ctx.newPage();
  await fakeCloud(a);
  await ready(a);
  await patch(a, 40);
  await tab(a, 'मैं').click();
  await google(a);

  // A second phone (its own IndexedDB) on the same account brings the progress down.
  const b = await ctx.newPage();
  await fakeCloud(b); await secondPhone(b); await fakeVoice(b);
  await b.setViewportSize({ width: 360, height: 740 });
  await b.goto('/');
  await b.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await b.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();
  await b.getByRole('button', { name: 'Google से लॉगिन' }).click();
  await expect(b.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
  expect((await state(b, 'chess-coach-2')).xp).toBe(40);

  // The first phone plays on: a real change, saved online when it opens.
  await patch(a, 90, Date.now());
  await expect.poll(() => onlineXp(a)).toBe(90);

  // The next day the second phone opens again (same tab, so still logged in); Home rolls the day's class
  // (a save) before the online copy arrives.
  await b.clock.install({ time: Date.now() + 86_400_000 });
  await b.goto('/');
  await expect.poll(async () => (await state(b, 'chess-coach-2')).xp).toBe(90);
  await b.waitForTimeout(4000);
  expect(await onlineXp(a)).toBe(90);
  await ctx.close();
});

/** The xp of the only profile row on the pretend server. */
const onlineXp = (page: Page) => page.evaluate(() => {
  const db = JSON.parse(localStorage.getItem('cloud-fake-db') ?? '{"profiles":{}}') as { profiles: Record<string, { state: { xp: number } }> };
  return Object.values(db.profiles)[0]?.state.xp;
});

/** The pretend server's profile rows, as the given account would see them online. */
const onlineIds = (page: Page, owner: string) => page.evaluate(owner => {
  const db = JSON.parse(localStorage.getItem('cloud-fake-db') ?? '{"profiles":{}}') as { profiles: Record<string, { owner: string }> };
  return Object.entries(db.profiles).filter(([, p]) => p.owner === owner).map(([id]) => id);
}, owner);
const G = 'u:google@test.local';

async function google(page: Page) {
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).first().click();
  await page.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();
  await page.getByRole('button', { name: 'Google से लॉगिन' }).click();
  await expect(page.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
}
async function logoutKeep(page: Page) {
  await page.getByRole('button', { name: 'लॉगआउट' }).click();
  await page.getByRole('button', { name: 'हाँ, रहने दें' }).click();
  await expect(card(page)).toBeVisible();
}
async function removeCurrent(page: Page, how: 'सिर्फ़ इस फ़ोन से' | 'ऑनलाइन से भी') {
  await page.getByRole('button', { name: 'बदलो', exact: true }).click();
  await page.getByRole('button', { name: 'प्रोफ़ाइल मिटाओ' }).click();
  await page.getByRole('button', { name: how }).click();
}

test('profiles are linked one by one, never to another account, and removed from the phone or online', async ({ browser }) => {
  const one = await browser.newContext();
  const page = await one.newPage();
  const errs = watchErrors(page);
  await fakeCloud(page);
  await ready(page);
  // Logged out with nothing linked on this phone: the card says progress can come back.
  await expect(page.getByText('पहले लॉगिन किया था? लॉगिन कीजिए, प्रोग्रेस वापस आएगी।')).toBeVisible();
  await google(page);
  const first = (await onlineIds(page, G))[0]!;

  // A second profile is not saved online until the adult says so.
  await openRow(page, 'इस फ़ोन की प्रोफ़ाइलें');
  await page.getByRole('button', { name: 'नई प्रोफ़ाइल' }).click();
  await onboard(page);
  await expect(page.locator('#board .q')).toHaveCount(64);
  await page.keyboard.press('Escape');
  await tab(page, 'मैं').click();
  await expect(page.getByText('इस प्रोफ़ाइल को भी ऑनलाइन सेव करें?')).toBeVisible();
  expect(await onlineIds(page, G)).toEqual([first]);
  await page.getByRole('button', { name: 'सेव करें', exact: true }).click();
  await expect(page.getByText(/^✓ ऑनलाइन सेव है/)).toBeVisible();
  await expect(page.getByText('इस प्रोफ़ाइल को भी ऑनलाइन सेव करें?')).toHaveCount(0);
  expect((await onlineIds(page, G)).length).toBe(2);
  await noOverflow(page);

  // Another account on this phone: the linked profiles never go to it.
  await logoutKeep(page);
  await expect(page.getByText('पहले लॉगिन किया था? लॉगिन कीजिए, प्रोग्रेस वापस आएगी।')).toHaveCount(0);
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await page.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();
  await page.getByLabel('ईमेल').fill('b@test.local');
  await page.getByRole('button', { name: 'ईमेल पर कोड भेजें' }).click();
  await page.getByLabel('कोड').fill('123456');
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await expect(page.getByText('b•••@test.local')).toBeVisible();
  await expect(page.getByText('ये प्रोफ़ाइल किसी दूसरे खाते से सेव है, इसलिए इस खाते में सेव नहीं होगी।')).toBeVisible();
  await expect(page.getByText('इस प्रोफ़ाइल को भी ऑनलाइन सेव करें?')).toHaveCount(0);
  await page.waitForTimeout(3500);
  expect(await onlineIds(page, 'u:b@test.local')).toEqual([]);
  await logoutKeep(page);
  await google(page);

  // The second profile goes from this phone only; the first one online too.
  const second = (await onlineIds(page, G)).find(x => x !== first)!;
  await removeCurrent(page, 'सिर्फ़ इस फ़ोन से');
  await expect(page.locator('h1')).toBeVisible();
  expect((await onlineIds(page, G)).sort()).toEqual([first, second].sort());
  await tab(page, 'मैं').click();
  await removeCurrent(page, 'ऑनलाइन से भी');
  await expect.poll(() => onlineIds(page, G)).toEqual([second]);

  // On a new phone only the second one comes back.
  const two = await browser.newContext({ storageState: await one.storageState() });
  const b = await two.newPage();
  await fakeVoice(b);
  await b.goto('/');
  await b.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await b.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();
  await b.getByRole('button', { name: 'Google से लॉगिन' }).click();
  await expect(b.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
  expect((await profileList(b)).map(p => p.id)).toEqual([second]);
  expect(errs).toEqual([]);
  await one.close(); await two.close();
});

test('with no internet, delete says so and keeps the account; logout still works', async ({ page }) => {
  await fakeCloud(page);
  await ready(page);
  await google(page);
  await page.evaluate(() => localStorage.setItem('cloud-fake-down', '1'));
  await page.getByRole('button', { name: 'मेरा खाता', exact: true }).click();
  await page.getByRole('button', { name: 'मेरा खाता और सारा डेटा मिटाइए' }).click();
  await page.getByRole('button', { name: 'हाँ, सब मिटाइए' }).click();
  await expect(page.getByText('अभी नहीं हो सका। इंटरनेट देखकर फिर कोशिश कीजिए।')).toBeVisible();
  await expect(page.getByText('g•••@test.local')).toBeVisible();
  await tab(page, 'मैं').click();
  await expect(page.getByRole('button', { name: 'लॉगआउट' })).toBeVisible();
  await logoutKeep(page);
});

const consents = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('cloud-fake-db') ?? '{"consents":[]}') as { consents: unknown[] }).consents.length);

test('a login cut short by the internet: the error offers a retry, and the retry finishes it', async ({ page }) => {
  await fakeCloud(page);
  await ready(page);
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await page.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();
  // The internet drops between Google's answer and the saving.
  await page.evaluate(() => localStorage.setItem('cloud-fake-down', '1'));
  await page.getByRole('button', { name: 'Google से लॉगिन' }).click();
  await expect(page.getByText('अभी लॉगिन नहीं हो सका। इंटरनेट देखकर फिर कोशिश कीजिए।')).toBeVisible();
  const again = page.getByRole('button', { name: 'फिर कोशिश कीजिए' });
  await expect(again).toBeVisible();
  // Logged in already: the 18+ tick and the ways in are not offered again.
  await expect(page.getByRole('button', { name: 'Google से लॉगिन' })).toHaveCount(0);
  await page.evaluate(() => localStorage.removeItem('cloud-fake-down'));
  await again.click();
  await expect(page.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
  expect(await consents(page)).toBe(1);
});

test('a login cut short (the Android app closed during it) finishes the next time the app opens', async ({ page }) => {
  await fakeCloud(page);
  await ready(page);
  await page.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await page.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();
  await page.evaluate(() => localStorage.setItem('cloud-fake-down', '1'));
  await page.getByRole('button', { name: 'Google से लॉगिन' }).click();
  await expect(page.getByRole('button', { name: 'फिर कोशिश कीजिए' })).toBeVisible();
  // A closed app keeps only what is in localStorage (the server's session is kept there too); it opens at home,
  // here two hours later: a login whose account was already in waits however long it takes.
  await page.evaluate(() => { localStorage.removeItem('cloud-fake-down'); for (const k of ['login-pending', 'after-login', 'join']) sessionStorage.removeItem(k); });
  await page.clock.install({ time: Date.now() + 2 * 3600_000 });
  await page.goto('/');
  await expect(page.getByText('✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।')).toBeVisible();
  expect(await consents(page)).toBe(1);
  // Done once: opening the app again does not log in again.
  await page.goto('/');
  await expect(page.locator('nav.tabs')).toBeVisible();
  expect(await consents(page)).toBe(1);
});
