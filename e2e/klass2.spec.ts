// A coach makes a class and invites by WhatsApp; a student opens the link, logs in and joins (spec 2026-12-27 login and coach).
import { test, expect, type Page } from '@playwright/test';
import { fakeCloud, fakeVoice, move, noOverflow, onboard, piece, secondPhone, tab, watchErrors } from './helpers.ts';

async function ready(page: Page) {
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await onboard(page);
  await expect(page.locator('#board .q')).toHaveCount(64);
  await page.keyboard.press('Escape');
  await tab(page, 'मैं').click();
}
const tick = (page: Page) => page.getByLabel('मैं 18 साल या उससे बड़ा/बड़ी हूँ।').check();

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
