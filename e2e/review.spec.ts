// The game review: from the result screen and from "past games", with the real engine.
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, noVoice, said, move, piece, noOverflow, watchErrors, tab, onTab, state, onboard, friendGame, openRow } from './helpers.ts';

/** `level` is the answer to "how much do you play?": 0 is new to chess, 3 plays well. */
async function welcome(page: Page, level = 0, voice = fakeVoice) {
  await voice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await onboard(page, level);
  await expect(page.locator('#board i').first()).toBeAttached({ timeout: 20_000 });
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

// Kept games with their engine lines already filled in, so the coach's words do not depend on a search.
const one = (cp: number, ...pv: string[]) => ({ cp, pv });
const START = [one(20, 'e2e4'), one(10, 'd2d4')], AFTER_F3 = [one(200, 'e7e5', 'g1f3'), one(90, 'd7d5')];
const AFTER_E5 = [one(-200, 'e2e3', 'd8h4'), one(-220, 'd2d4')], MATE_NEXT = [{ mate: 1, pv: ['d8h4'] }, one(300, 'e5e4')];
/** 2.g4 lets the queen mate. White's moments: f3 (the game turned) and g4 (the worst). Black's: Qh4. */
const FOOL = { id: 'fool', date: 20000, pgn: '1. f3 e5 2. g4 Qh4#', side: null, opp: 'friend', result: 'b', attempts: [],
  evals: [START, AFTER_F3, AFTER_E5, MATE_NEXT, null] };
/** The coach took back 2.g4 and the child then played 2.e3. */
const TAKEN = { id: 'taken', date: 20000, pgn: '1. f3 e5 2. e3', side: 'w', opp: 1, result: 'b',
  attempts: [{ ply: 2, uci: 'g2g4', san: 'g4', after: [{ mate: 1, pv: ['d8h4'] }] }], evals: [START, AFTER_F3, AFTER_E5, [one(200, 'd7d5')]] };
/** Three moves each, none of which loses anything. */
const EVEN = (id: string, side: 'w' | null) => ({ id, date: 20001, pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5', side, opp: side ? 1 : 'friend', result: 'draw', attempts: [],
  evals: Array.from({ length: 7 }, () => [one(0, 'a2a3')]) });

/** Put kept games (newest first) into the current profile, reload and open the profile tab. */
async function seed(page: Page, games: object[] = [{ ...TAKEN, id: 'seeded', attempts: [{ ply: 2, uci: 'g2g4', san: 'g4' }], evals: undefined }]) {
  await page.evaluate(games => new Promise<void>((ok, no) => {
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => {
      const os = r.result.transaction('kv', 'readwrite').objectStore('kv'), p = os.get('profiles');
      p.onsuccess = () => {
        const key = `state:${p.result.current}`, q = os.get(key);
        q.onsuccess = () => { os.put({ ...q.result, games }, key).onsuccess = () => ok(); };
      };
      p.onerror = () => no(p.error);
    };
    r.onerror = () => no(r.error);
  }), games);
  await page.reload();
  await tab(page, 'मैं').click();
  await openRow(page, 'पुराने गेम');
}
const openReview = async (page: Page, i = 0) => { await openRow(page, 'पुराने गेम'); await page.locator('.games button').nth(i).click(); };

const caption = (page: Page) => page.locator('.coach .caption');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const LEAD = /कमज़ोर चाल देखें|पलड़ा|चाल अच्छी रही/;
/** With every sentence the coach says, note what the review screen shows at that moment. */
const watchSaid = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { log: { text: string; move: string; now: string }[]; speechSynthesis: { speak(u: { text: string }): void } };
  w.log = [];
  const speak = w.speechSynthesis.speak.bind(w.speechSynthesis);
  w.speechSynthesis.speak = u => {
    w.log.push({ text: u.text, move: document.querySelector('.movelist [aria-current]')?.textContent ?? '', now: document.querySelector('.review .now')?.textContent ?? '' });
    speak(u);
  };
});
const log = (page: Page) => page.evaluate(() => (window as unknown as { log: { text: string; move: string; now: string }[] }).log);

test('the coach goes through the key moments by itself, and can be skipped and heard again', async ({ page }) => {
  const errs = watchErrors(page);
  await welcome(page);
  await watchSaid(page);
  await seed(page, [FOOL]);
  await openReview(page);
  await expect(button(page, 'छोड़ें')).toBeVisible();
  await expect.poll(async () => (await log(page)).filter(x => LEAD.test(x.text)).length, { timeout: 30_000 }).toBe(3);
  await expect(button(page, 'कोच से सुनो')).toBeVisible({ timeout: 20_000 });

  const all = await log(page), leads = all.filter(x => LEAD.test(x.text));
  // White's moments first, then Black's, each naming the side and with the board on that move.
  expect(leads.map(x => x.text)).toEqual(['यहाँ से खेल का पलड़ा सफ़ेद के ख़िलाफ़ हो गया।', 'आइए, सफ़ेद की सबसे कमज़ोर चाल देखें।', 'काले की यह चाल अच्छी रही।']);
  expect(leads[0]!.move).toContain('f3');
  expect(leads[1]!.move).toContain('g4');
  expect(leads[2]!.move).toContain('Qh4');
  expect(leads[1]!.now).toContain('इस चाल से पहले');
  // A reason follows each lead-in, and nothing is longer than two sentences.
  for (const lead of leads) expect(all[all.indexOf(all.find(x => x.text === lead.text)!) + 1]!.text).not.toMatch(LEAD);
  expect(all.length).toBeGreaterThanOrEqual(6);
  for (const x of all) expect((x.text.match(/[.?!।]+/g) ?? []).length, x.text).toBeLessThanOrEqual(2);
  await expect(caption(page)).not.toBeEmpty();
  await noOverflow(page);

  // Again, and skip: no more speech, and the list is in view.
  const before = (await said(page)).length;
  await button(page, 'कोच से सुनो').click();
  await expect.poll(async () => (await said(page)).length).toBeGreaterThan(before);
  await button(page, 'छोड़ें').click();
  const stopped = (await said(page)).length;
  await expect(button(page, 'कोच से सुनो')).toBeVisible();
  // The reason for the move on the board stays up.
  await expect(caption(page)).not.toBeEmpty();
  await expect(page.locator('.movelist')).toBeInViewport();
  await page.waitForTimeout(2000);
  expect((await said(page)).length).toBe(stopped);

  // Stepping by hand and leaving stop the coach too.
  await button(page, 'कोच से सुनो').click();
  await button(page, 'शुरुआत').click();
  await expect(button(page, 'कोच से सुनो')).toBeVisible();
  await button(page, 'कोच से सुनो').click();
  await page.keyboard.press('Escape');
  await onTab(page, 'मैं');
  const left = (await said(page)).length;
  await page.waitForTimeout(2000);
  expect((await said(page)).length).toBe(left);
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});

test('every move is explained in words, read aloud on request, and played on', async ({ page }) => {
  await welcome(page);
  await seed(page, [FOOL]);
  await openReview(page);
  await button(page, 'छोड़ें').click();
  await button(page, 'शुरुआत').click();
  await expect(button(page, 'सुनिए')).toHaveCount(0);
  await expect(caption(page)).toBeEmpty();
  // Stepping is enough: right or wrong, each move has its reason.
  for (let i = 0; i < 4; i++) { await button(page, 'अगली चाल').click(); await expect(caption(page)).not.toBeEmpty(); }

  await moves(page).filter({ hasText: 'g4' }).click();
  await expect(caption(page)).toContainText('1 चाल में मात');
  await expect(caption(page)).toContainText('बेहतर चाल थी प्यादा e3 पर');
  const before = (await said(page)).length;
  await button(page, 'सुनिए').click();
  await expect.poll(async () => (await said(page)).length).toBeGreaterThan(before);
  expect((await said(page)).at(-1)).toContain('मात');

  // The mistake and its answer, on the board; then back to the move.
  await button(page, 'देखिए आगे क्या होता').click();
  await expect(page.locator('.review .now')).toContainText('इस चाल के बाद');
  await on(page, 'g4', 'wp');
  await on(page, 'h4', 'bq');
  await expect(page.locator('.review .now')).toContainText('काला: क्वीन h4 पर');
  await noOverflow(page);
  await button(page, 'चाल पर वापस').click();
  await on(page, 'g2', 'wp');
  await expect(page.locator('.review .now')).toContainText('बड़ी गलती');
  // Stepping away ends it too.
  await button(page, 'देखिए आगे क्या होता').click();
  await button(page, 'अगली चाल').click();
  await expect(current(page)).toContainText('Qh4');
  await expect(page.locator('.review .now')).not.toContainText('इस चाल के बाद');
  // A beginner is not shown the engine's line or number.
  await expect(page.locator('.coach .expert')).toHaveCount(0);
});

test('the summary: accuracy for both players, phases with enough moves, and puzzles for the weakness', async ({ page }) => {
  await welcome(page);
  await seed(page, [FOOL, EVEN('even', null)]);
  await openReview(page);
  const player = (side: string) => page.locator('.summary section', { has: page.getByRole('heading', { name: side, exact: true }) });
  await expect(player('सफ़ेद')).toContainText(/सटीकता \d+%/);
  await expect(player('काला')).toContainText(/सटीकता 100%/);
  // Two moves of White's: no number for the opening.
  await expect(page.locator('.summary')).not.toContainText('ओपनिंग');
  await expect(player('सफ़ेद')).toContainText('सुधार कहाँ करें');
  await expect(player('सफ़ेद')).toContainText('मात तो नहीं आ रही');
  await expect(player('काला')).not.toContainText('सुधार कहाँ करें');
  await noOverflow(page);
  await player('सफ़ेद').getByRole('button', { name: 'इसकी पहेलियाँ खेलो' }).click();
  await expect(page.locator('#board')).toBeVisible();

  await page.goto('/#profile');
  await openReview(page, 1);
  await expect(player('सफ़ेद')).toContainText('ओपनिंग 100%');
  await expect(player('काला')).toContainText('ओपनिंग 100%');
  await expect(page.locator('.summary')).not.toContainText('सुधार कहाँ करें');
  // Nothing to show the child: no button to hear it.
  await expect(button(page, 'कोच से सुनो')).toHaveCount(0);
  await expect(button(page, 'छोड़ें')).toHaveCount(0);
});

test('a good player also sees the best line and the evaluation, and a rise in accuracy', async ({ page }) => {
  await welcome(page, 3);
  await seed(page, [EVEN('new', 'w'), TAKEN]);
  await openReview(page);
  await expect(page.locator('.summary')).toContainText(/पिछले गेम से \d+ ज़्यादा/);
  await page.keyboard.press('Escape');
  await openReview(page, 1);
  await expect(page.locator('.summary')).not.toContainText('पिछले गेम');
  await page.getByRole('button', { name: 'कोच ने यहाँ रोका' }).click();
  await expect(page.locator('.coach .expert')).toContainText('आकलन: -2.0');
  await expect(page.locator('.coach .expert')).toContainText('सबसे अच्छी लाइन: प्यादा e3 पर, क्वीन h4 पर');
  await noOverflow(page);
});

test('"try it yourself" opens the board before the mistake and comes back to the review', async ({ page }) => {
  const errs = watchErrors(page);
  await welcome(page);
  await seed(page, [TAKEN, FOOL]);
  await openReview(page);
  // The analysis of a coach game files the child's mistake in the mistake notebook.
  await button(page, 'छोड़ें').click();
  // Two: 1.f3 and the taken-back 2.g4.
  await expect.poll(async () => (await state(page)).slips.length).toBe(2);
  /** The saved mistake of the position before 2.g4. */
  const g4Slip = async () => ((await state(page)).slips as { fen: string; box: number }[]).find(x => x.fen.split(' ')[5] === '2')!;
  expect((await g4Slip()).box).toBe(0);
  await page.getByRole('button', { name: 'कोच ने यहाँ रोका' }).click();
  const tryIt = button(page, 'खुद कोशिश करो');

  // Giving up: leaving the board goes back to the review.
  await tryIt.click();
  await piece(page, 'g2', 'wp');
  await page.keyboard.press('Escape');
  await expect(page.locator('.review .now')).toContainText('पहली कोशिश: g4');
  await on(page, 'g2', 'wp');
  await on(page, 'f3', 'wp');
  await on(page, 'e5', 'bp');

  // The browser's back does the same.
  await tryIt.click();
  await piece(page, 'g2', 'wp');
  await page.goBack();
  await expect(page.locator('.review .now')).toContainText('पहली कोशिश: g4');

  await tryIt.click();
  await move(page, 'e2', 'e3');
  await expect(page.locator('.review .now')).toContainText('पहली कोशिश: g4', { timeout: 20_000 });
  expect((await g4Slip()).box).toBe(1);
  // Coming back does not start the moments over.
  await expect(button(page, 'कोच से सुनो')).toBeVisible();
  await expect(button(page, 'छोड़ें')).toHaveCount(0);
  // One press of the browser's back leaves the review: the try added no history entry.
  await page.goBack();
  await onTab(page, 'मैं');
  // Going forward again is a fresh look: from the start, with the moments.
  await page.goForward();
  await button(page, 'छोड़ें').click();
  await page.locator('.backb').click();
  await onTab(page, 'मैं');

  // A friend game: the move can be tried, and nothing is added to the mistake notebook.
  await openReview(page, 1);
  await button(page, 'छोड़ें').click();
  await moves(page).filter({ hasText: 'Qh4' }).click();
  await expect(tryIt).toHaveCount(0);
  await moves(page).filter({ hasText: 'g4' }).click();
  await tryIt.click();
  await move(page, 'e2', 'e3');
  await expect(page.locator('.review .now')).toContainText('g4', { timeout: 20_000 });
  expect((await state(page)).slips.length).toBe(2);
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});

test('a try in a review opened from the result screen leaves the way back to it', async ({ page }) => {
  await welcome(page);
  await tab(page, 'खेलें').click();
  await friendGame(page);
  await move(page, 'f2', 'f3');
  await move(page, 'e7', 'e5');
  await move(page, 'g2', 'g4');
  await move(page, 'd8', 'h4');
  await button(page, 'गेम रिव्यू').click({ timeout: 10_000 });
  await expect(page.locator('.analysing')).toHaveCount(0, { timeout: 30_000 });
  await button(page, 'छोड़ें').click();
  await moves(page).filter({ hasText: 'g4' }).click();
  await button(page, 'खुद कोशिश करो').click();
  await move(page, 'e2', 'e3');
  await expect(page.locator('.review .now')).toContainText('g4', { timeout: 20_000 });
  await page.locator('.backb').click();
  await expect(page.locator('h1')).toContainText('काले मोहरे जीत गए');
  // Opened again from there, it starts afresh.
  await button(page, 'गेम रिव्यू').click();
  await expect(button(page, 'छोड़ें')).toBeVisible();
});

test('with no voice the words are captions and the moments still move on', async ({ page }) => {
  await welcome(page, 0, noVoice);
  await seed(page, [FOOL]);
  await openReview(page);
  await expect(caption(page)).toContainText('पलड़ा सफ़ेद के ख़िलाफ़');
  await expect(current(page)).toContainText('f3');
  await expect(caption(page)).toContainText('कमज़ोर चाल', { timeout: 25_000 });
  await expect(current(page)).toContainText('g4');
  await expect(caption(page)).toContainText('काले की यह चाल', { timeout: 25_000 });
  await expect(current(page)).toContainText('Qh4');
});

test('a friend game is reviewed: marks, stepping, graph, resume and back', async ({ page }) => {
  const errs = watchErrors(page);
  await welcome(page);
  await tab(page, 'खेलें').click();
  await friendGame(page);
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
  await tab(page, 'मैं').click();
  await openRow(page, 'पुराने गेम');
  const past = page.locator('.games button');
  await expect(past).toHaveCount(1);
  await expect(past).toContainText('दोस्त');
  await watchProgress(page);
  await past.click();
  await expect(moves(page)).toHaveCount(4);
  await expect(moves(page).nth(2)).toContainText('बड़ी गलती', { timeout: 30_000 });
  await expect(page.locator('.analysing')).toHaveCount(0, { timeout: 30_000 });
  // The coach now takes the board through the key moments; this test steps through by hand.
  await button(page, 'छोड़ें').click();
  await button(page, 'शुरुआत').click();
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
  await expect(lines.nth(1)).toHaveCSS('stroke', 'rgb(21, 128, 61)');
  // Each column of the move list is named for its side.
  await expect(page.getByRole('columnheader', { name: 'सफ़ेद' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'काला' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await on(page, 'g2', 'wp');
  await page.getByRole('button', { name: 'आखिरी चाल' }).click();
  await on(page, 'h4', 'bq');
  // A great or good move has an amber arrow, the colour of its mark.
  await expect(page.locator('.review .mini svg line')).toHaveCSS('stroke', 'rgb(245, 184, 61)');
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
  await onTab(page, 'मैं');
  await openRow(page, 'पुराने गेम');
  await expect(page.locator('.games button')).toContainText('काला');
  await page.locator('.games button').click();
  await page.locator('.backb').click();
  await onTab(page, 'मैं');
  // Without a game there is nothing to show.
  await page.goto('/#review');
  await page.reload();
  await expect(page.locator('nav.tabs')).toBeVisible();
  await onTab(page, 'आज');
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});

test('a coach game shows where the coach stopped the child, and its accuracy in the past games', async ({ page }) => {
  const errs = watchErrors(page);
  await welcome(page);
  await tab(page, 'मैं').click();
  // Without games there is no past-games row at all
  await expect(page.locator('summary', { hasText: 'पुराने गेम' })).toHaveCount(0);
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
  await tab(page, 'मैं').click();
  await openRow(page, 'पुराने गेम');
  await page.locator('.games button').click();
  await expect(page.getByRole('alert')).toContainText('जाँच पूरी नहीं कर पाया', { timeout: 40_000 });
  await expect(moves(page)).toHaveCount(3);
  await page.context().unroute('**/engine/stockfish*');
  await page.getByRole('button', { name: 'दोबारा कोशिश कीजिए' }).click();
  await expect(moves(page).nth(2)).toContainText(/शानदार|अच्छी|ठीक|चूक|गलती/, { timeout: 40_000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('.analysing')).toHaveCount(0, { timeout: 30_000 });
});

test('if the review screen cannot be loaded, a calm message leads home', async ({ page }) => {
  await welcome(page);
  await seed(page);
  await page.route('**/assets/Review-*.js', r => r.abort());
  await openReview(page);
  await expect(page.getByRole('alert')).toContainText('जाँच पूरी नहीं कर पाया');
  await page.locator('#main').getByRole('button', { name: 'होम', exact: true }).click();
  await onTab(page, 'आज');
});
