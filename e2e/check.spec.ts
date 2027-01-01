// The first question and the first games: how the coach finds the level and makes the plan (spec 2027-01-01 first games).
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, move, noOverflow, piece, state, tab, watchErrors } from './helpers.ts';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name });

async function patch(page: Page, x: object) {
  await page.evaluate(x => new Promise<void>(ok => {
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => {
      const os = r.result.transaction('kv', 'readwrite').objectStore('kv'), p = os.get('profiles');
      p.onsuccess = () => { const k = 'state:' + p.result.current, q = os.get(k); q.onsuccess = () => { os.put({ ...q.result, ...x }, k).onsuccess = () => ok(); }; };
    };
  }), x);
  await page.reload();
}
async function open(page: Page) {
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await button(page, 'शुरू करें').click();
  await expect(page.locator('h1')).toHaveText('क्या आप शतरंज में बिल्कुल नए हैं?');
}

test('a beginner goes straight into the first class', async ({ page }) => {
  await open(page);
  await noOverflow(page);
  await button(page, /^हाँ, मैं नया/).click();
  await piece(page, 'a1', 'wr');
  await expect(page.locator('#lessonbar h2')).toHaveText('रूक · सबक');
  expect((await state(page)).start).toBe(0);
});

test('someone who can play plays three games, and the plan comes from them', async ({ page }) => {
  test.setTimeout(150_000);
  const errs = watchErrors(page);
  await open(page);
  await button(page, /^नहीं, मुझे खेलना आता है/).click();
  await expect(page.locator('.how3 li')).toHaveCount(3);
  await noOverflow(page);
  await button(page, 'पहला गेम शुरू करें').click();
  await piece(page, 'e2', 'wp');
  // The coach does not help in these games, and says so.
  await expect(page.getByText('इस गेम में मैं चुप रहूँगा')).toBeVisible();
  await expect(page.locator('#tools').getByRole('button', { name: 'इशारा', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // Home is about the games, with one main button; before any game the answer can be changed.
  await expect(page.locator('.ck-games li')).toHaveCount(3);
  await expect(page.locator('#main button.main')).toHaveCount(1);
  await expect(page.locator('.idea')).toHaveCount(0);
  await noOverflow(page);

  // One move from mate: the game really ends, and counts.
  await patch(page, { game: { pgn: '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6', side: 'w', noHelp: true } });
  await button(page, 'अपना खेल जारी रखें').click();
  await move(page, 'h5', 'f7');
  await expect(button(page, 'गेम 2 खेलिए')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-tip]')).toContainText('कोई बड़ी चूक नहीं हुई');
  expect(await state(page)).toMatchObject({ level: 2, check: { games: [{ opp: 1, score: 1 }] } });
  await tab(page, 'आज').click();
  await expect(page.locator('.ck-games li').first()).toContainText('जीत');
  await expect(button(page, 'समय कम है, प्लान अभी बनाइए')).toBeVisible();

  // Two more, the second one lost.
  const s = await state(page), g = s.games[0];
  await patch(page, {
    games: [{ ...g, id: 'c', opp: 1 }, { ...g, id: 'b', opp: 2, result: 'b', pgn: '1. f3 e5 2. g4 Qh4#' }, g], level: 2,
    check: { games: [...s.check.games, { id: 'b', opp: 2, score: 0 }, { id: 'c', opp: 1, score: 1 }] }
  });
  await expect(page.locator('h1')).toHaveText('आपका प्लान तैयार है');
  await expect(page.locator('.say')).toContainText('पड़ाव 4, मज़बूत खेल');
  // The coach looks through the games by itself; their mistakes lead the plan.
  await expect(page.locator('.ck-games')).toContainText(/सटीकता \d+%/, { timeout: 40_000 });
  await expect(page.getByText('आपके गेम जाँच रहा हूँ', { exact: false })).toHaveCount(0, { timeout: 40_000 });
  await expect(page.locator('.ck-plan li')).toHaveCount(3);
  await noOverflow(page);
  const first = await page.locator('.ck-plan li strong').first().textContent();
  await button(page, 'पहली क्लास शुरू करें').click();
  await expect(page.locator('#lessonbar h2')).toContainText(first!);
  expect(await state(page)).toMatchObject({ start: 3, noHelp: false });
  await page.keyboard.press('Escape');
  await tab(page, 'आज').click();
  await expect(page.locator('.idea h2')).toHaveText(first!);
  expect(errs).toEqual([]);
});

test('before the first game the answer can be changed', async ({ page }) => {
  await open(page);
  await button(page, /^नहीं, मुझे खेलना आता है/).click();
  await button(page, 'पहला गेम शुरू करें').click();
  await piece(page, 'e2', 'wp');
  await page.keyboard.press('Escape');
  await button(page, 'जवाब बदलिए').click();
  await expect(page.locator('h1')).toHaveText('क्या आप शतरंज में बिल्कुल नए हैं?');
});

test('after a first game with a big slip the coach says one useful thing', async ({ page }) => {
  const errs = watchErrors(page);
  await open(page);
  await button(page, /^नहीं, मुझे खेलना आता है/).click();
  await button(page, 'पहला गेम शुरू करें').click();
  await piece(page, 'e2', 'wp');
  await page.keyboard.press('Escape');
  // A slip earlier in the game is remembered after leaving it, and told even when the game is won.
  await patch(page, { game: { pgn: '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6', side: 'w', noHelp: true, worst: { fen: 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2', played: ['g2', 'g4'], best: ['e2', 'e4'], move: 2, loss: 50, fact: { id: 'allowsMate', priority: 1, vars: { n: 1 } } } } });
  await button(page, 'अपना खेल जारी रखें').click();
  await move(page, 'h5', 'f7');
  await expect(page.locator('[data-tip]')).toContainText('चाल 2, g4: इस चाल के बाद 1 चाल में मात हो सकती है।', { timeout: 20_000 });
  await expect(page.locator('[data-tip]')).toContainText('इससे बेहतर चाल e4 थी।');
  await expect(page.locator('#main button.main')).toHaveCount(1);
  await noOverflow(page);
  expect(errs).toEqual([]);
});
