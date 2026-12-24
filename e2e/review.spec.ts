// The game review: from the result screen and from "past games", with the real engine.
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, move, piece, noOverflow, watchErrors, tab, onTab, state } from './helpers.ts';

async function welcome(page: Page) {
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await page.getByRole('button', { name: 'आगे' }).click();
  await page.locator('.opts button').first().click();
  await page.getByRole('button', { name: 'आगे' }).click();
  await page.getByRole('button', { name: /शुरू/ }).click();
  await piece(page, 'a1', 'wr');
  await page.keyboard.press('Escape');
}

/** Record every progress line the page shows; with `leaveAt`, press the back button as soon as that many are done. */
const watchProgress = (page: Page, leaveAt?: number) => page.evaluate(leaveAt => {
  const w = window as unknown as { progress: number[]; watcher?: MutationObserver };
  w.progress = [];
  w.watcher?.disconnect();
  let left = false;
  w.watcher = new MutationObserver(() => {
    const m = document.querySelector('.analysing')?.textContent?.match(/(\d+)\/(\d+)/);
    if (!m) return;
    w.progress.push(Number(m[1]));
    if (leaveAt && !left && Number(m[1]) >= leaveAt) { left = true; document.querySelector<HTMLButtonElement>('.backb')!.click(); }
  });
  w.watcher.observe(document.body, { subtree: true, childList: true, characterData: true });
}, leaveAt);
const progress = (page: Page) => page.evaluate(() => (window as unknown as { progress: number[] }).progress);

const moves = (page: Page) => page.locator('.movelist .move');
/** The piece on a square of the review board, seen from White. */
const cell = (page: Page, sq: string) => page.locator('.review .mini b').nth((8 - Number(sq[1])) * 8 + sq.charCodeAt(0) - 97);
const on = (page: Page, sq: string, p: string) => expect(cell(page, sq).locator(`i.${p}`)).toHaveCount(1);
const current = (page: Page) => page.locator('.movelist .move[aria-current=step]');

/** Put one kept game into the current profile and reload: the coach took back 2.g4 and the child then played 2.e3. */
async function seed(page: Page) {
  await page.evaluate(() => new Promise<void>((ok, no) => {
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => {
      const os = r.result.transaction('kv', 'readwrite').objectStore('kv'), p = os.get('profiles');
      p.onsuccess = () => {
        const key = `state:${p.result.current}`, q = os.get(key);
        q.onsuccess = () => {
          const game = { id: 'seeded', date: 20000, pgn: '1. f3 e5 2. e3', side: 'w', opp: 1, result: 'b', attempts: [{ ply: 2, uci: 'g2g4', san: 'g4' }] };
          os.put({ ...q.result, games: [game] }, key).onsuccess = () => ok();
        };
      };
      p.onerror = () => no(p.error);
    };
    r.onerror = () => no(r.error);
  }));
  await page.reload();
  await tab(page, 'प्रोफ़ाइल').click();
}

test('a friend game is reviewed: marks, stepping, graph, resume and back', async ({ page }) => {
  const errs = watchErrors(page);
  await welcome(page);
  await tab(page, 'खेलो').click();
  await page.locator('section', { hasText: 'दोस्त के साथ खेलो' }).getByRole('button', { name: /शुरू/ }).click();
  await move(page, 'f2', 'f3');
  await move(page, 'e7', 'e5');
  await move(page, 'g2', 'g4');
  await move(page, 'd8', 'h4');
  const open = page.getByRole('button', { name: 'गेम रिव्यू' });
  await expect(open).toBeVisible({ timeout: 10_000 });

  // Leave after the first position is done: back goes to the result screen.
  await watchProgress(page, 1);
  await open.click();
  await expect.poll(async () => (await progress(page)).at(-1) ?? 0).toBeGreaterThanOrEqual(1);
  await expect(page.locator('h1')).toContainText('काले मोहरे जीत गए');
  const first = await progress(page);
  expect(first[0]).toBe(0);
  const kept = (await state(page)).games[0].evals.length as number;
  expect(kept).toBeGreaterThanOrEqual(1);
  expect(kept).toBeLessThan(5);

  // Reopen from the past games: it goes on from where it was.
  await tab(page, 'प्रोफ़ाइल').click();
  const past = page.locator('.games button');
  await expect(past).toHaveCount(1);
  await expect(past).toContainText('दोस्त');
  await watchProgress(page);
  await past.click();
  await expect(moves(page)).toHaveCount(4);
  await expect(moves(page).nth(2)).toContainText('बड़ी गलती', { timeout: 30_000 });
  await expect(page.locator('.analysing')).toHaveCount(0, { timeout: 30_000 });
  expect((await progress(page)).length).toBeGreaterThan(0);
  for (const n of await progress(page)) expect(n).toBeGreaterThanOrEqual(kept);
  for (let i = 0; i < 4; i++) await expect(moves(page).nth(i)).toContainText(/शानदार|अच्छी|ठीक|चूक|गलती/);
  await noOverflow(page);

  // Keys and buttons move the board.
  await on(page, 'g2', 'wp');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  // A blunder is shown on the position before it, so both arrows start on their pieces.
  await expect(current(page)).toContainText('g4');
  await on(page, 'g2', 'wp');
  await expect(cell(page, 'g4').locator('i')).toHaveCount(0);
  await on(page, 'f3', 'wp');
  await expect(page.locator('.review .now')).toContainText('बड़ी गलती');
  await expect(page.locator('.review .now')).toContainText('बेहतर चाल');
  await expect(page.locator('.review .now')).toContainText('इस चाल से पहले');
  await expect(page.getByRole('img', { name: /इस चाल से पहले/ })).toBeVisible();
  const lines = page.locator('.review .mini svg line');
  await expect(lines).toHaveCount(2);
  await expect(lines.nth(0)).toHaveCSS('stroke', 'rgb(214, 58, 46)');
  await expect(lines.nth(1)).toHaveCSS('stroke', 'rgb(47, 158, 110)');
  // Each column of the move list is named for its side.
  await expect(page.getByRole('columnheader', { name: 'सफ़ेद' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'काला' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await on(page, 'g2', 'wp');
  await page.getByRole('button', { name: 'आखिरी चाल' }).click();
  await on(page, 'h4', 'bq');
  // A great or good move has a gold arrow.
  await expect(page.locator('.review .mini svg line')).toHaveCSS('stroke', 'rgb(242, 180, 26)');
  await page.getByRole('button', { name: 'पिछली चाल' }).click();
  await on(page, 'd8', 'bq');
  await page.getByRole('button', { name: 'शुरुआत' }).click();
  await on(page, 'f2', 'wp');
  await page.getByRole('button', { name: 'अगली चाल' }).click();
  await expect(current(page)).toContainText('f3');
  await page.getByRole('button', { name: 'अगली चाल' }).click();
  // A good move is shown on the position after it.
  await on(page, 'e5', 'bp');
  await expect(page.locator('.review .now')).not.toContainText('इस चाल से पहले');

  // Tapping a move or the graph jumps there.
  await moves(page).nth(3).click();
  await on(page, 'h4', 'bq');
  const graph = page.getByRole('img', { name: /ग्राफ़/ });
  await expect(graph).toBeVisible();
  const box = (await graph.boundingBox())!;
  await graph.click({ position: { x: 3, y: box.height / 2 } });
  await on(page, 'f2', 'wp');
  await expect(current(page)).toHaveCount(0);
  await graph.click({ position: { x: box.width - 3, y: box.height / 2 } });
  await on(page, 'h4', 'bq');

  // Escape and the back button return to where the review was opened.
  await page.keyboard.press('Escape');
  await onTab(page, 'प्रोफ़ाइल');
  await expect(page.locator('.games button')).toContainText('काला');
  await page.locator('.games button').click();
  await page.locator('.backb').click();
  await onTab(page, 'प्रोफ़ाइल');
  // Without a game there is nothing to show.
  await page.goto('/#review');
  await page.reload();
  await expect(page.locator('nav.tabs')).toBeVisible();
  await onTab(page, 'होम');
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});

test('a coach game shows where the coach stopped the child, and its accuracy in the past games', async ({ page }) => {
  const errs = watchErrors(page);
  await welcome(page);
  await tab(page, 'प्रोफ़ाइल').click();
  await expect(page.getByRole('heading', { name: 'पुराने गेम' })).toBeVisible();
  await expect(page.locator('.games')).toHaveCount(0);
  await seed(page);
  const past = page.locator('.games button');
  await expect(past).toContainText('कोच: ठीक ठाक');
  await expect(past).toContainText('इस बार कोच जीता');
  await expect(past).not.toContainText('सटीकता');
  await past.click();
  await expect(moves(page)).toHaveCount(3);
  await expect(page.locator('.analysing')).toHaveCount(0, { timeout: 30_000 });
  await page.getByRole('button', { name: 'कोच ने यहाँ रोका' }).click();
  await expect(page.locator('.review .now')).toContainText('पहली कोशिश: g4');
  await expect(page.locator('.review .now')).toContainText('बड़ी गलती');
  // The first try is shown on the position before it, with its arrow and the better move's.
  await on(page, 'g2', 'wp');
  await expect(cell(page, 'g4').locator('i')).toHaveCount(0);
  await expect(page.locator('.review .mini svg line')).toHaveCount(2);
  await noOverflow(page);
  await page.getByRole('button', { name: 'पिछली चाल' }).click();
  await on(page, 'g2', 'wp');
  await page.keyboard.press('Escape');
  await expect(past).toContainText(/सटीकता \d+%/);
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});

test('an engine that fails gives a calm message, and trying again works', async ({ page }) => {
  // The first engine worker cannot load; the watchdog gives up on it and the next search starts a new one.
  await page.context().route('**/engine/stockfish*', r => r.abort());
  await welcome(page);
  await seed(page);
  await tab(page, 'प्रोफ़ाइल').click();
  await page.locator('.games button').click();
  await expect(page.getByRole('alert')).toContainText('जाँच पूरी नहीं कर पाया', { timeout: 40_000 });
  await expect(moves(page)).toHaveCount(3);
  await page.context().unroute('**/engine/stockfish*');
  await page.getByRole('button', { name: 'दोबारा कोशिश कीजिए' }).click();
  await expect(moves(page).nth(2)).toContainText(/शानदार|अच्छी|ठीक|चूक|गलती/, { timeout: 40_000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('.analysing')).toHaveCount(0, { timeout: 30_000 });
});
