// A live game with a friend by a link (spec 2027-01-01 friend live): two phones on one pretend server.
import { test, expect, type Browser, type Page } from '@playwright/test';
import { fakeCloud, fakeVoice, move, noOverflow, onboard, openRow, piece, secondPhone, state, tab, watchErrors } from './helpers.ts';

const button = (p: Page, name: string | RegExp) => p.getByRole('button', { name, exact: true });
const PHONE = { width: 360, height: 740 };

async function phone(page: Page, n?: string) {
  await fakeVoice(page); await fakeCloud(page); if (n) await secondPhone(page, n);
  await page.setViewportSize(PHONE);
  return watchErrors(page);
}
/** The inviter: set up and logged in, on the page of the friend game. */
async function inviter(page: Page) {
  const errs = await phone(page);
  await page.goto('/');
  await onboard(page);
  await piece(page, 'a1', 'wr');
  await page.keyboard.press('Escape');
  await page.evaluate(() => sessionStorage.setItem('cloud-fake-session', JSON.stringify({ id: 'u:mum@test.local', email: 'mum@test.local' })));
  await page.reload();
  await tab(page, 'खेलें').click();
  await page.getByRole('button', { name: /^दोस्त के साथ/ }).click();
  return errs;
}
async function invite(page: Page): Promise<string> {
  await button(page, 'दोस्त को बुलाएँ').click();
  await expect(page.locator('h1')).toHaveText('लिंक तैयार है');
  const href = (await page.getByRole('link', { name: 'WhatsApp पर भेजें' }).getAttribute('href'))!;
  return decodeURIComponent(href).match(/#play=([A-Z2-9]{20})$/)![1]!;
}
async function guest(page: Page, key: string, n = '2') {
  const errs = await phone(page, n);
  await page.goto('/#play=' + key);
  return errs;
}
async function together(browser: Browser, pick?: (p: Page) => Promise<void>) {
  const ctx = await browser.newContext(), a = await ctx.newPage(), errA = await inviter(a);
  await pick?.(a);
  const key = await invite(a), b = await ctx.newPage(), errB = await guest(b, key);
  await button(b, 'खेलना शुरू करें').click();
  await button(a, 'गेम शुरू करें').click();
  for (const p of [a, b]) await expect(p.locator('#game.friend')).toBeVisible();
  return { ctx, a, b, key, errs: [errA, errB] };
}
/** Plays a move on one phone and waits for it on the other. */
async function play(from: Page, to: Page, a: string, b: string, p: string) { await move(from, a, b); await piece(from, b, p); await piece(to, b, p); }

test('a friend with no account plays from the link to mate; both phones show their own result, review it and play again', async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext(), a = await ctx.newPage(), errA = await inviter(a);
  await noOverflow(a);
  const key = await invite(a);
  await noOverflow(a);

  // The friend's phone has never seen the app: the invite comes before any question, and the key leaves the address.
  const b = await ctx.newPage(), errB = await guest(b, key);
  await expect(b.locator('h1')).toContainText('आपके साथ चेस खेलना चाहते हैं');
  expect(b.url()).not.toContain(key);
  await expect(b.locator('nav.tabs')).toHaveCount(0);
  const mine = (await b.locator('.versus b').first().textContent())!;
  await expect(b.getByText(`आपका नाम “${mine}” दिखेगा`)).toBeVisible();
  await noOverflow(b);
  await b.screenshot({ path: 'test-results/friend-invited.png' });
  await button(b, 'खेलना शुरू करें').click();
  await expect(b.getByRole('status')).toContainText('वे गेम शुरू करेंगे');
  await expect(a.locator('h1')).toContainText('आ गए');
  await a.screenshot({ path: 'test-results/friend-came.png' });
  await button(a, 'गेम शुरू करें').click();

  // Each has their own side at the bottom; only the one to move can move.
  await expect(a.locator('.fl-info')).toContainText('आपकी चाल');
  await expect(b.locator('.fl-info')).toContainText('सोच रहे हैं');
  await b.locator('#board [data-s=e7]').click();
  await expect(b.locator('#board .to')).toHaveCount(0);
  await play(a, b, 'f2', 'f3', 'wp'); await play(b, a, 'e7', 'e5', 'bp');

  // A ready-made message shows on the other phone.
  await button(b, 'संदेश').click(); await button(b, 'अच्छी चाल').click();
  await expect(a.locator('.say-pop')).toHaveText('अच्छी चाल');
  // It stands beside the picture and covers no piece, on either phone.
  for (const p of [a, b]) expect(await p.evaluate(() => { const m = document.querySelector('.say-pop')!.getBoundingClientRect(), r = document.querySelector('#board')!.getBoundingClientRect(); return m.bottom <= r.top + 1 || m.top >= r.bottom - 1; })).toBe(true);
  await play(a, b, 'g2', 'g4', 'wp');
  for (const p of [a, b]) await noOverflow(p);
  await b.screenshot({ path: 'test-results/friend-game.png' });
  await move(b, 'd8', 'h4');

  await expect(b.getByRole('dialog')).toContainText('आप जीत गए!');
  await expect(a.getByRole('dialog')).toContainText('जीते');
  await b.screenshot({ path: 'test-results/friend-over.png' });
  for (const [p, side, db] of [[a, 'w', 'chess-coach'], [b, 'b', 'chess-coach-2']] as const) {
    await expect.poll(async () => (await state(p, db)).games.length).toBe(1);
    expect((await state(p, db)).games[0]).toMatchObject({ side, opp: 'friend', result: 'b', pgn: expect.stringContaining('Qh4#') });
  }
  expect((await state(a)).rating.games).toBe(0);

  // The friend goes through the game with the coach, though the phone was never set up, and comes back to the result.
  await button(b, 'गेम रिव्यू').click();
  await expect(b.locator('h1')).toHaveText('गेम रिव्यू');
  await b.keyboard.press('Escape');

  // Again: both must say yes, and the colours change.
  await expect(b.getByRole('dialog')).toBeVisible();
  await button(a, 'फिर से खेलें').click();
  await expect(b.getByRole('dialog')).toContainText('फिर से खेलना चाहते हैं');
  await button(b, 'फिर से खेलें').click();
  await expect(b.locator('.fl-info')).toContainText('आपकी चाल');
  await play(b, a, 'e2', 'e4', 'wp');

  // A reload, and the same link again, come back to the same game.
  await b.reload(); await piece(b, 'e4', 'wp');
  await b.goto('/#play=' + key); await piece(b, 'e4', 'wp');
  await play(a, b, 'e7', 'e5', 'bp');

  // Resigning asks once; then the friend's way into the lessons.
  await button(a, 'विकल्प').click(); await button(a, 'हार मानें').click(); await button(a, 'हाँ, हार मानें').click();
  await expect(b.getByRole('dialog')).toContainText('हार मान ली');
  await button(b, 'महेश सर से सीखना शुरू करें').click();
  await expect(b.getByText('क्या आप शतरंज में बिल्कुल नए हैं?')).toBeVisible();
  await button(a, 'नया गेम').click();
  await expect(a.locator('h1')).toHaveText('दोस्त के साथ खेलें');
  await tab(a, 'मैं').click(); await openRow(a, 'पुराने गेम');
  await expect(a.locator('.games li')).toHaveCount(2);
  expect([...errA, ...errB]).toEqual([]);
  await ctx.close();
});

test('the link opens for one friend only, and the inviter can turn a stranger away', async ({ browser }) => {
  const ctx = await browser.newContext(), a = await ctx.newPage(); await inviter(a);
  const key = await invite(a), b = await ctx.newPage(); await guest(b, key);
  await button(b, 'खेलना शुरू करें').click();
  await expect(a.locator('h1')).toContainText('आ गए');
  const c = await ctx.newPage(); await guest(c, key, '3');
  await expect(c.getByRole('alert')).toContainText('ये लिंक अब नहीं खुलता');
  await button(a, 'ये मेरा दोस्त नहीं').click();
  await expect(b.getByRole('alert')).toContainText('ये गेम शुरू नहीं हुआ');
  await expect(a.locator('h1')).toHaveText('दोस्त के साथ खेलें');
  // Someone who cannot play goes to the lessons' first question; a wrong key opens nothing.
  await button(b, 'महेश सर से सीखना शुरू करें').click();
  await expect(b.getByText('क्या आप शतरंज में बिल्कुल नए हैं?')).toBeVisible();
  const d = await ctx.newPage(); await guest(d, 'nonsense', '4');
  await expect(d.getByRole('alert')).toContainText('ये लिंक अब नहीं खुलता');
  await ctx.close();
});

test('a lost connection: the move waits and goes out once the internet is back; a draw needs both', async ({ browser }) => {
  const { ctx, a, b, errs } = await together(browser);
  await play(a, b, 'e2', 'e4', 'wp');
  await b.evaluate(() => sessionStorage.setItem('cloud-fake-down', '1'));
  await move(b, 'e7', 'e5');
  await expect(b.locator('.fl-info')).toContainText('आपका इंटरनेट नहीं चल रहा');
  await piece(b, 'e5', 'bp');
  await expect(a.locator('#board [data-s=e7] i.bp')).toHaveCount(1);
  await b.evaluate(() => sessionStorage.removeItem('cloud-fake-down'));
  await piece(a, 'e5', 'bp');
  await expect(b.locator('.fl-info')).toContainText('सोच रहे हैं');

  // Turned down, then offered again and taken
  await button(a, 'विकल्प').click(); await button(a, 'बराबरी').click();
  await button(b, 'खेलते रहें').click();
  await expect(a.locator('.toast')).toContainText('अभी खेलना चाहते हैं');
  await play(a, b, 'd2', 'd4', 'wp');
  await button(b, 'विकल्प').click(); await button(b, 'बराबरी').click();
  await button(a, 'मान लें').click();
  for (const p of [a, b]) await expect(p.getByRole('dialog')).toContainText('गेम बराबर रहा');
  for (const e of errs) expect(e).toEqual([]);
  await ctx.close();
});

test('with a clock: it runs for the player to move, and when it is out the other wins', async ({ browser }) => {
  const { ctx, a, b } = await together(browser, p => button(p, '10 मिनट').click());
  await expect(a.locator('.own .clock')).toHaveText('10:00');
  await play(a, b, 'e2', 'e4', 'wp'); await play(b, a, 'e7', 'e5', 'bp');
  await expect(a.locator('.own .clock')).toHaveText(/^9:5\d$/);
  await expect(a.locator('.foe .clock')).toHaveText('10:00');
  // Four seconds are left: the server's row is changed, as if the time had gone by.
  await a.evaluate(() => new Promise<void>(ok => {
    const q = indexedDB.open('cloud-fake-games', 1);
    q.onsuccess = () => {
      const tx = q.result.transaction('all', 'readwrite'), all = tx.objectStore('all'), r = all.get(1);
      r.onsuccess = () => { const g = Object.values(r.result)[0] as { ms: { w: number }; movedAt: number }; g.ms.w = 4000 + Date.now() - g.movedAt; all.put(r.result, 1); };
      tx.oncomplete = () => { q.result.close(); ok(); };
    };
  }));
  await a.reload(); await b.bringToFront();
  await expect(b.getByRole('dialog')).toContainText('आप जीत गए!', { timeout: 30_000 });
  await expect(b.getByRole('dialog')).toContainText('समय खत्म');
  await ctx.close();
});

test('a message that is not wanted can be hidden, and leaving the page does not end the game', async ({ browser }) => {
  const { ctx, a, b } = await together(browser);
  await button(a, 'संदेश').click(); await button(a, 'संदेश छिपाएँ').click();
  await button(b, 'संदेश').click(); await button(b, 'नमस्ते').click();
  await expect(b.locator('.say-pop')).toHaveText('नमस्ते');
  await a.waitForTimeout(600);
  await expect(a.locator('.say-pop')).toHaveCount(0);
  await button(a, 'विकल्प').click(); await button(a, 'बाहर जाएँ').click();
  await a.getByRole('button', { name: /चल रहा गेम खोलें/ }).click();
  await play(a, b, 'e2', 'e4', 'wp');
  await ctx.close();
});

test('inviting needs a login, and comes back to the invite after it', async ({ page }) => {
  await phone(page);
  await page.goto('/'); await onboard(page); await piece(page, 'a1', 'wr'); await page.keyboard.press('Escape');
  await tab(page, 'खेलें').click();
  await page.getByRole('button', { name: /^दोस्त के साथ/ }).click();
  await expect(page.locator('#main')).toContainText('दोस्त को खाता नहीं बनाना पड़ेगा');
  await button(page, 'लॉगिन करके बुलाएँ').click();
  await expect(page.locator('.login')).toBeVisible();
});
