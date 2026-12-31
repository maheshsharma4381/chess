// The coach test (spec 2026-12-30 coach ladder, step 2): opened by its link on a phone that never had the app.
import { test, expect } from '@playwright/test';
import { fakeVoice, move, noOverflow, piece, state, watchErrors } from './helpers.ts';

test('a tester opens the link, gives a rating, plays, gives up, and has a message to send', async ({ page }) => {
  const errs = watchErrors(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await fakeVoice(page); await page.goto('/#trial');
  const btn = (name: string | RegExp) => page.getByRole('button', { name });
  await expect(page.getByRole('heading', { name: 'कोच की जाँच' })).toBeVisible();
  await noOverflow(page); await page.waitForTimeout(400); await page.screenshot({ path: 'test-results/trial-start.png', fullPage: true });
  await page.getByLabel('आपकी रेटिंग').fill('16');
  await btn('आगे बढ़ें').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel('आपकी रेटिंग').fill('1650');
  await page.getByLabel('किसकी रेटिंग').selectOption('lichess');
  await btn('आगे बढ़ें').click();
  await btn('राधा मैम से खेलें').click();
  await expect(page.locator('#tools .mic')).toBeHidden();
  await move(page, 'e2', 'e4');
  await expect.poll(async () => (await state(page)).trial?.game?.pgn ?? '', { timeout: 20_000 }).toMatch(/1\. e4 \S+/);
  // A reload in the middle of a game: the test page is still there, and so is the game.
  await page.goto('/#trial'); await page.reload();
  await btn('बाज़ी जारी रखें').click(); await piece(page, 'e4', 'wp');
  await page.locator('#tools .exit').click();
  await btn('हार मानें').click(); await btn('हाँ, हार मानें').click();
  await expect(page.locator('#trial-msg')).toContainText('T1 1650 lichess 6w-1');
  await expect(btn('कबीर भैया से खेलें')).toBeVisible();
  const href = await page.getByRole('link', { name: 'नतीजा भेजिए' }).getAttribute('href');
  expect(decodeURIComponent(href!)).toContain('T1 1650 lichess 6w-1');
  await noOverflow(page); await page.waitForTimeout(400); await page.screenshot({ path: 'test-results/trial-end.png', fullPage: true });
  // Nothing else in the profile has changed, and the app's own first screen is still to come.
  const s = await state(page);
  expect([s.ready, s.xp, s.games.length, s.ladder]).toEqual([false, 0, 0, undefined]);
  await btn('English').click();
  await expect(page.getByRole('heading', { name: 'Test the coaches' })).toBeVisible();
  expect(errs).toEqual([]);
});
