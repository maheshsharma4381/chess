// A coach makes a class and invites by WhatsApp; a student opens the link, logs in and joins (spec 2026-12-27 login and coach).
import { test, expect, type Page } from '@playwright/test';
import { fakeCloud, fakeVoice, freshGame, friendGame, move, noOverflow, onboard, piece, secondPhone, state, tab, watchErrors } from './helpers.ts';

async function ready(page: Page) {
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await onboard(page);
  await expect(page.locator('#board .q')).toHaveCount(64);
  await page.keyboard.press('Escape');
  await tab(page, 'मैं').click();
}
const tick = (page: Page) => page.getByLabel('मैं 18+ हूँ और नियम और शर्तें मुझे मंज़ूर हैं।').check();

test('make a class, invite, join by the link, leave', async ({ browser }) => {
  const one = await browser.newContext();
  const coach = await one.newPage();
  const errs = watchErrors(coach);
  await fakeCloud(coach);
  await ready(coach);
  await coach.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await tick(coach);
  await coach.getByRole('button', { name: 'Google से लॉगिन' }).click();
  await coach.getByRole('button', { name: 'कोच या क्लास?' }).click();
  await expect(coach.getByText('जिसका कोच नहीं, उसे यहाँ कुछ नहीं करना।')).toBeVisible();
  await coach.getByRole('button', { name: 'मेरी क्लास बनाइए' }).click();
  await coach.getByLabel('क्लास का नाम').fill('शर्मा चेस अकादमी');
  await coach.getByLabel('आपका नाम (छात्रों को दिखेगा)').fill('अमित सर');
  await coach.getByRole('button', { name: 'बनाइए', exact: true }).click();
  await expect(coach.getByRole('heading', { name: 'शर्मा चेस अकादमी' })).toBeVisible();
  await expect(coach.getByText('छात्रों को बुलाइए')).toBeVisible();
  const code = (await coach.locator('.k2-code').textContent())!.trim();
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{5}$/);
  const wa = await coach.getByRole('link', { name: '🟢 WhatsApp पर बुलावा भेजें' }).getAttribute('href');
  expect(wa).toContain('wa.me');
  expect(decodeURIComponent(wa!)).toContain(`#join=${code}`);
  await noOverflow(coach);
  // The profile tab now has the coach's button.
  await tab(coach, 'मैं').click();
  await expect(coach.getByRole('button', { name: '♟ मेरी क्लास (कोच)' })).toBeVisible();

  // The student: another phone (its own profiles), the same pretend server.
  const kid = await one.newPage();
  await secondPhone(kid);
  const kidErrs = watchErrors(kid);
  // The student finishes the rook lesson first, so the summary the coach reads has something in it.
  await fakeVoice(kid);
  await kid.setViewportSize({ width: 360, height: 740 });
  await kid.goto('/');
  await onboard(kid);
  await piece(kid, 'a1', 'wr');
  for (const [a, b] of [['a1', 'a7'], ['a7', 'd7'], ['d7', 'd3'], ['d3', 'h3'], ['h3', 'h7']] as const) await move(kid, a, b);
  await expect(kid.locator('h1')).toContainText('सीख लिया', { timeout: 10_000 });
  await tab(kid, 'मैं').click();
  await kid.goto(`/#join=${code}`);
  await expect(kid.getByText('अमित सर ने आपको बुलाया है')).toBeVisible();
  await expect(kid.getByText('शर्मा चेस अकादमी')).toBeVisible();
  await expect(kid.getByText(/आपका ईमेल नहीं।/)).toBeVisible();
  await noOverflow(kid);
  await kid.getByRole('button', { name: 'लॉगिन करके जुड़िए' }).click();
  await expect(kid.getByText('अमित सर की क्लास से जुड़ने के लिए')).toBeVisible();
  await expect(kid.getByText('छात्र बच्चा है? माता-पिता अपने खाते से लॉगिन करें।')).toBeVisible();
  await tick(kid);
  await kid.getByLabel('ईमेल').fill('kabir@test.local');
  await kid.getByRole('button', { name: 'ईमेल पर कोड भेजें' }).click();
  await kid.getByLabel('कोड').fill('123456');
  await kid.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await kid.getByRole('button', { name: 'जुड़िए', exact: true }).click();
  await expect(kid.getByText('✓ अमित सर की क्लास से जुड़ गए')).toBeVisible();
  await expect(kid.getByText('क्लास · शर्मा चेस अकादमी · कोच: अमित सर')).toBeVisible();
  await noOverflow(kid);

  // The coach's list: who played today and what; the student page has the week.
  await coach.getByRole('button', { name: '♟ मेरी क्लास (कोच)' }).click();
  await expect(coach.getByText('1 छात्र · आज 1 ने खेला')).toBeVisible();
  await expect(coach.getByText('आज खेला · 1 सबक')).toBeVisible();
  // The student has the app open: live, and the day's line stays beside the pill.
  await expect(coach.locator('.klass-row .live-pill')).toHaveText('लाइव');
  await noOverflow(coach);
  await coach.locator('.klass-row').click();
  await expect(coach.getByRole('img', { name: /पिछले 7 दिन में हर दिन का काम/ })).toBeVisible();
  await expect(coach.locator('.k2-counts div').first()).toHaveText('सबक1');
  await expect(coach.getByText('kabir@test.local')).toHaveCount(0);
  await noOverflow(coach);

  // A code that does not exist: a calm line and a way home, no login loop.
  await kid.goto('/#join=ZZZZZ');
  await expect(kid.getByText('ये कोड नहीं मिला। कोच से दोबारा लिंक माँगिए।')).toBeVisible();
  await kid.getByRole('button', { name: 'ठीक है' }).click();
  await expect(kid.locator('nav.tabs')).toBeVisible();

  // Leaving takes the class card away.
  await tab(kid, 'मैं').click();
  await kid.getByRole('button', { name: 'क्लास छोड़िए' }).click();
  await kid.getByRole('button', { name: 'हाँ, छोड़िए' }).click();
  await expect(kid.getByText('क्लास छोड़ दी।')).toBeVisible();
  await expect(kid.getByText(/^क्लास · /)).toHaveCount(0);

  // The class goes away while its invite card is open: joining says the code is gone, not "try again".
  const gone = (on: boolean) => kid.evaluate(([c, on]) => {
    const db = JSON.parse(localStorage.getItem('cloud-fake-db')!) as { classes: Record<string, { code: string; archived: boolean }> };
    for (const k of Object.values(db.classes)) if (k.code === c) k.archived = on;
    localStorage.setItem('cloud-fake-db', JSON.stringify(db));
  }, [code, on] as const);
  await kid.goto(`/#join=${code}`);
  await expect(kid.getByText('अमित सर ने आपको बुलाया है')).toBeVisible();
  await gone(true);
  await kid.getByRole('button', { name: 'जुड़िए', exact: true }).click();
  await expect(kid.getByText('ये कोड नहीं मिला। कोच से दोबारा लिंक माँगिए।')).toBeVisible();
  await expect(kid.getByText('अभी नहीं हो सका। इंटरनेट देखकर फिर कोशिश कीजिए।')).toHaveCount(0);
  await gone(false);
  await kid.getByRole('button', { name: 'ठीक है' }).click();
  await tab(kid, 'मैं').click();

  // Back in by the same link (logged in: one tap), then the coach removes the student.
  await kid.goto(`/#join=${code}`);
  await kid.getByRole('button', { name: 'जुड़िए', exact: true }).click();
  await expect(kid.getByText('क्लास · शर्मा चेस अकादमी · कोच: अमित सर')).toBeVisible();
  await tab(coach, 'मैं').click();
  await coach.getByRole('button', { name: '♟ मेरी क्लास (कोच)' }).click();
  await coach.locator('.klass-row').click();
  await coach.getByRole('button', { name: 'हटाइए', exact: true }).click();
  await coach.getByRole('button', { name: 'हाँ, हटाइए' }).click();
  await expect(coach.locator('.klass-row')).toHaveCount(0);
  await expect(coach.getByText('अभी कोई छात्र नहीं जुड़ा। ऊपर का बुलावा भेजिए।')).toBeVisible();
  expect(errs).toEqual([]);
  expect(kidErrs).toEqual([]);
  await one.close();
});

const FORK = [['fork1', '6k1/5ppp/8/8/8/8/5PPP/r2R2K1 b - - 0 1', 'a1a2 d1d8', 800]];

/** A coach with a class, and students who joined it by the link, each on a phone of their own (one browser, one pretend server). */
async function classOf(browser: import('@playwright/test').Browser, kids: string[]) {
  const ctx = await browser.newContext();
  const coach = await ctx.newPage();
  await fakeCloud(coach);
  await ready(coach);
  await coach.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
  await tick(coach);
  await coach.getByRole('button', { name: 'Google से लॉगिन' }).click();
  await coach.getByRole('button', { name: 'कोच या क्लास?' }).click();
  await coach.getByRole('button', { name: 'मेरी क्लास बनाइए' }).click();
  await coach.getByLabel('क्लास का नाम').fill('शर्मा चेस अकादमी');
  await coach.getByLabel('आपका नाम (छात्रों को दिखेगा)').fill('अमित सर');
  await coach.getByRole('button', { name: 'बनाइए', exact: true }).click();
  const code = (await coach.locator('.k2-code').textContent())!.trim();
  const pages: Page[] = [];
  for (const [i, email] of kids.entries()) {
    const kid = await ctx.newPage();
    await secondPhone(kid, String(i + 2));
    await kid.route('**/puzzles/*.json', r => r.fulfill({ json: FORK }));
    await ready(kid);
    await kid.goto(`/#join=${code}`);
    await kid.getByRole('button', { name: 'लॉगिन करके जुड़िए' }).click();
    await tick(kid);
    await kid.getByLabel('ईमेल').fill(email);
    await kid.getByRole('button', { name: 'ईमेल पर कोड भेजें' }).click();
    await kid.getByLabel('कोड').fill('123456');
    await kid.getByRole('button', { name: 'लॉगिन करें', exact: true }).click();
    await kid.getByRole('button', { name: 'जुड़िए', exact: true }).click();
    await expect(kid.getByText('✓ अमित सर की क्लास से जुड़ गए')).toBeVisible();
    pages.push(kid);
  }
  await tab(coach, 'मैं').click();
  await coach.getByRole('button', { name: '♟ मेरी क्लास (कोच)' }).click();
  return { ctx, coach, kids: pages };
}

test('homework: the coach gives it, the student does it, the coach sees it and reminds', async ({ browser }) => {
  const { ctx, coach, kids: [kabir, riya] } = await classOf(browser, ['kabir@test.local', 'riya@test.local']);
  const errs = [watchErrors(coach), watchErrors(kabir!), watchErrors(riya!)];
  await coach.getByRole('button', { name: '+ होमवर्क दीजिए' }).click();
  const sheet = coach.getByRole('dialog', { name: 'होमवर्क दीजिए' });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: 'पहेलियाँ', exact: true }).click();
  await sheet.getByLabel('किस तरह की पहेलियाँ').selectOption('fork');
  await sheet.getByRole('button', { name: '5', exact: true }).click();
  await sheet.getByRole('button', { name: 'कल', exact: true }).click();
  await noOverflow(coach);
  await sheet.getByRole('button', { name: 'होमवर्क भेजें' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(coach.getByText('✓ होमवर्क भेज दिया')).toBeVisible();

  // The student's "आज": the coach's homework on top, then one fork puzzle solved.
  await kabir!.reload();
  await tab(kabir!, 'आज').click();
  const card = kabir!.locator('.chw');
  await expect(card).toContainText('कोच का होमवर्क');
  await expect(card).toContainText('फोर्क · 5 पहेलियाँ');
  await expect(card).toContainText('अमित सर ने दिया · कल तक · 0/5');
  await noOverflow(kabir!);
  await card.getByRole('button', { name: 'होमवर्क शुरू करें' }).click();
  // The opponent's first move comes first.
  await piece(kabir!, 'a2', 'br');
  await move(kabir!, 'd1', 'd8');
  await expect(kabir!.locator('h1')).toBeVisible();
  await tab(kabir!, 'आज').click();
  await expect(kabir!.locator('.chw')).toContainText('1/5');
  await expect(kabir!.locator('.chw').getByRole('button', { name: 'जारी रखें' })).toBeVisible();

  // Riya opens the app, so her homework is seen but not started.
  await riya!.reload();
  await tab(riya!, 'आज').click();
  await expect(riya!.locator('.chw')).toContainText('0/5');

  // The coach's homework chip: who finished, who is on it, who has not started; and a reminder.
  await tab(coach, 'मैं').click();
  await coach.getByRole('button', { name: '♟ मेरी क्लास (कोच)' }).click();
  await coach.getByRole('button', { name: 'होमवर्क', exact: true }).click();
  await expect(coach.getByText('0 पूरा · 1 चल रहा · 1 शुरू नहीं')).toBeVisible();
  await coach.getByRole('button', { name: 'याद दिलाएँ' }).click();
  await expect(coach.getByText('✓ याद दिलाया')).toBeVisible();
  await noOverflow(coach);

  // The reminder shows once.
  await riya!.reload();
  await tab(riya!, 'आज').click();
  await expect(riya!.getByText('अमित सर ने याद दिलाया: फोर्क · 5 पहेलियाँ')).toBeVisible();
  await riya!.reload();
  await tab(riya!, 'आज').click();
  await expect(riya!.locator('.chw')).toBeVisible();
  await expect(riya!.getByText(/ने याद दिलाया/)).toHaveCount(0);

  // A second fetch does not start the count again.
  await kabir!.reload();
  await tab(kabir!, 'आज').click();
  await expect(kabir!.locator('.chw')).toContainText('1/5');
  for (const e of errs) expect(e).toEqual([]);
  await ctx.close();
});

test('live: the coach watches a coach game, sees it stop, and sees only "दोस्त से गेम" for a friend game', async ({ browser }) => {
  const { ctx, coach, kids: [kabir] } = await classOf(browser, ['kabir@test.local']);
  const errs = [watchErrors(coach), watchErrors(kabir!)];
  await tab(kabir!, 'खेलें').click();
  await freshGame(kabir!);
  await move(kabir!, 'e2', 'e4');

  const row = coach.locator('.klass-row');
  await expect(row.locator('.live-pill')).toHaveText('लाइव', { timeout: 5000 });
  await expect(row).toContainText('कोच से गेम, चाल 1');
  await row.click();
  await expect(coach.locator('#board [data-s=e4] i.wp')).toHaveCount(1, { timeout: 3000 });
  await expect(coach.locator('#board button, #board [tabindex="0"]')).toHaveCount(0);
  await noOverflow(coach);

  // The next move shows too, once the coach has replied (this phone's profiles are in its own database).
  await expect.poll(async () => (await state(kabir!, 'chess-coach-2')).game?.pgn ?? '', { timeout: 20_000 }).toMatch(/1\. e4 \S+/);
  await move(kabir!, 'd2', 'd4');
  await expect(coach.locator('#board [data-s=d4] i.wp')).toHaveCount(1, { timeout: 3000 });

  // Off the board but in the app: still live, saying only that, with no old board left on screen.
  await kabir!.keyboard.press('Escape');
  await expect(coach.getByText('ऐप में हैं')).toBeVisible({ timeout: 3000 });
  await expect(coach.locator('#board')).toHaveCount(0);
  await tab(kabir!, 'आज').click();
  await expect(coach.getByText('ऐप में हैं')).toBeVisible();

  // Out of the app (another app in front, or the phone locked): not live.
  const shown = (on: boolean) => kabir!.evaluate(on => {
    Object.defineProperty(document, 'visibilityState', { value: on ? 'visible' : 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, on);
  await shown(false);
  await expect(coach.getByText('अभी लाइव नहीं')).toBeVisible({ timeout: 3000 });
  await shown(true);
  await expect(coach.getByText('ऐप में हैं')).toBeVisible({ timeout: 3000 });

  // A game with a friend on the same phone: only that it is one.
  await tab(kabir!, 'खेलें').click();
  await friendGame(kabir!);
  await move(kabir!, 'e2', 'e4');
  await expect(coach.getByText('दोस्त से गेम', { exact: true })).toBeVisible({ timeout: 3000 });
  await expect(coach.locator('#board')).toHaveCount(0);
  for (const e of errs) expect(e).toEqual([]);
  await ctx.close();
});
