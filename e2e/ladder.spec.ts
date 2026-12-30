// कोच को हराओ (spec 2026-12-30 coach ladder): the hill, a coach's page, a real game, a win that opens the next coach, giving up.
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, move, noOverflow, onboard, piece, state, tab, watchErrors } from './helpers.ts';

const btn = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
/** Put a ladder into the saved profile, then load the app again. */
async function put(page: Page, ladder: unknown) {
  await page.evaluate(l => new Promise<void>((ok, no) => {
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => {
      const os = r.result.transaction('kv', 'readwrite').objectStore('kv'), p = os.get('profiles');
      p.onsuccess = () => { const k = `state:${p.result.current}`, q = os.get(k); q.onsuccess = () => { const w = os.put({ ...q.result, ladder: l }, k); w.onsuccess = () => ok(); w.onerror = () => no(w.error); }; };
    };
    r.onerror = () => no(r.error);
  }), ladder);
  await page.goto('/#ladder'); await page.reload();
}
async function setUp(page: Page) {
  await fakeVoice(page); await page.goto('/'); await onboard(page);
  await btn(page, /वापस जाएँ|घर|आज|होम/).first().click();
  await tab(page, 'खेलें').click();
}

test('from Play to the hill, a first game against Golu, left and continued, on a small phone', async ({ page }) => {
  const errs = watchErrors(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await setUp(page);
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/ladder-play.png', fullPage: true });
  await btn(page, /कोच को हराओ/).click();
  await expect(page.locator('.lco')).toHaveCount(8);
  await expect(page.locator('.lco[data-st=now]')).toBeInViewport();
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/ladder-hill.png', fullPage: true });

  await btn(page, /राधा मैम/).click();
  await expect(page.getByRole('heading', { name: 'जल्द आ रहा है' })).toBeVisible();
  await expect(btn(page, /से खेलें/)).toHaveCount(0);
  await btn(page, 'वापस').click();
  await btn(page, /मिनी/).click();
  await expect(page.getByText('पहले गोलू को हराइए।')).toBeVisible();
  await btn(page, 'वापस').click();
  await btn(page, /गोलू/).click();
  await noOverflow(page);
  await page.waitForTimeout(500); await page.screenshot({ path: 'test-results/ladder-coach.png', fullPage: true });
  await btn(page, 'गोलू से खेलें').click();
  await expect(page.locator('#lessonbar')).toContainText('जीत 0/3');
  await expect(btn(page, 'इशारा')).toBeHidden();
  await move(page, 'e2', 'e4'); await piece(page, 'e4', 'wp');
  // The coach has answered: it is the learner's move again.
  await expect.poll(async () => (await state(page)).ladder?.game?.pgn ?? '', { timeout: 20_000 }).toMatch(/1\. e4 \S+/);
  await page.screenshot({ path: 'test-results/ladder-board.png' });
  await page.locator('#tools .exit').click();
  await btn(page, 'बाज़ी जारी रखें').click();
  await piece(page, 'e4', 'wp');
  await page.goBack();
  await btn(page, 'हार मानें').click();
  await btn(page, 'हाँ, हार मानें').click();
  await expect(page.getByRole('img', { name: 'पिछले खेल: 0 जीते' })).toBeVisible();
  const s = await state(page);
  expect(s.ladder).toMatchObject({ last: 'l', n: 1 }); expect(s.ladder.game).toBeUndefined();
  expect(s.games[0]).toMatchObject({ opp: 'ladder', ladder: 0, result: 'b' });
  expect(errs).toEqual([]);
});

test('the third win beats Golu and leads to Mini', async ({ page }) => {
  const errs = watchErrors(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await setUp(page);
  await put(page, { won: [], last: 'wlw', n: 3, game: { pgn: '1. f3 e5 2. g4', side: 'b', ladder: 0, noHelp: true } });
  await btn(page, /गोलू/).click(); await btn(page, 'बाज़ी जारी रखें').click();
  await move(page, 'd8', 'h4');
  await expect(page.getByRole('heading', { name: 'गोलू को हरा दिया!' })).toBeVisible({ timeout: 20_000 });
  await noOverflow(page);
  await page.waitForTimeout(2500); await page.screenshot({ path: 'test-results/ladder-win.png', fullPage: true });
  await btn(page, 'मिनी से मिलिए').click();
  await expect(btn(page, 'मिनी से खेलें')).toBeVisible();
  expect(errs).toEqual([]);
});

test('a lost game shows the move, the reason and its lesson', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await setUp(page);
  const worst = { fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 2 3', played: ['h5', 'e5'], best: ['g1', 'f3'], move: 3, loss: 40, fact: { id: 'hangs', priority: 90, vars: { piece: 'q', sq: 'e5', by: 'n' } } };
  // The mate is on the board already: opening the game gives its result.
  await put(page, { won: [100], last: '', n: 2, game: { pgn: '1. f3 e5 2. g4 Qh4#', side: 'w', ladder: 1, noHelp: true, worst } });
  await btn(page, /मिनी/).click(); await btn(page, 'बाज़ी जारी रखें').click();
  await expect(page.getByRole('heading', { name: 'चाल 3 पर बड़ी चूक हुई' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'यह बाज़ी मिनी के नाम रही' })).toBeVisible();
  await expect(page.getByText('इस चाल के बाद e5 पर क्वीन मारी जा सकती है।')).toBeVisible();
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/ladder-loss.png', fullPage: true });
  await btn(page, 'सबक: मोहरों की कीमत').click();
  await expect(page.locator('#lessonbar')).toContainText('मोहरों की कीमत');
});

test('in English on a computer: all five beaten, a coach can be played again, and a reload keeps the page', async ({ page }) => {
  const errs = watchErrors(page);
  await setUp(page);
  await put(page, { won: [100, 101, 102, 103, 104], last: '', n: 20 });
  await tab(page, 'मैं').click();
  await page.evaluate(() => { location.hash = 'prefs'; });
  await btn(page, 'English').click();
  await page.evaluate(() => { location.hash = 'ladder'; });
  await expect(page.getByText('You have beaten all five coaches.', { exact: false })).toBeVisible();
  await expect(page.locator('.lco[data-st=won]')).toHaveCount(5);
  await page.waitForTimeout(400); await page.screenshot({ path: 'test-results/ladder-en.png', fullPage: true });
  await btn(page, /Kabir Bhaiya/).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Kabir Bhaiya' })).toBeVisible();
  await btn(page, 'Play again').click();
  // The twentieth game has been played, so the learner has white; the coach's games against a beaten coach show no count.
  await expect(page.locator('#lessonbar')).toHaveText('Kabir BhaiyaNo help');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Kabir Bhaiya' })).toBeVisible();
  expect(errs).toEqual([]);
});
