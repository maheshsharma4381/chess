// First load stays small (PRD 13 "Size"): the other piece sets and the engine wait until they are needed.
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, onboard, tab } from './helpers.ts';

function watch(page: Page) {
  const urls: string[] = [];
  page.on('request', r => urls.push(r.url()));
  return {
    more: () => urls.some(u => /pieces-more[^/]*\.css/.test(u)),
    engine: () => urls.some(u => /stockfish/.test(u))
  };
}

test('the Welcome flow loads neither the other piece sets nor the engine', async ({ page }) => {
  const w = watch(page);
  await fakeVoice(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'शुरू करें' })).toBeVisible();
  await page.waitForTimeout(2500);
  expect(w.more(), 'pieces-more.css requested').toBe(false);
  expect(w.engine(), 'engine requested').toBe(false);
});

test('Settings loads the other piece sets, so their swatches and the chosen set show pieces', async ({ page }) => {
  const w = watch(page);
  await fakeVoice(page);
  await page.goto('/');
  await onboard(page, 2);
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  expect(w.more()).toBe(false);
  await tab(page, 'प्रोफ़ाइल').click();
  await page.getByRole('button', { name: 'सेटिंग' }).click();
  const art = (sel: string) => page.locator(sel).first().evaluate(el => getComputedStyle(el).backgroundImage);
  await expect.poll(() => art('.sw[data-set=fantasy] .wn')).toMatch(/^url\("data:image\/svg\+xml/);
  const matte = await art('.sw[data-set=matte] .wn');
  expect(await art('.sw[data-set=fantasy] .wn')).not.toBe(matte);
  await page.getByRole('button', { name: 'फैंटेसी' }).click();

  // A reload with a non-matte set chosen loads the sets at start, without visiting Settings.
  const w2 = watch(page);
  await page.reload();
  await tab(page, 'खेलो').waitFor();
  await expect.poll(() => w2.more()).toBe(true);
});
