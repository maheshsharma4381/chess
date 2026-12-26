// The mistake notebook under Me (spec 2026-12-27 coaching room, section 8).
import { test, expect, type Page } from '@playwright/test';
import { fakeVoice, onboard, piece, tab, watchErrors } from './helpers.ts';

const KNIGHT = '4k3/8/8/1N6/8/8/8/4K3 w - - 0 1';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** Put mistakes into the current profile, due `dueIn` days from today, and reload. */
async function seedSlips(page: Page, slips: { fen: string; played: string[]; best: string[]; box: number; dueIn: number }[], kept = 0) {
  await page.evaluate(([slips, kept]) => new Promise<void>((ok, no) => {
    const d = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => {
      const os = r.result.transaction('kv', 'readwrite').objectStore('kv'), p = os.get('profiles');
      p.onsuccess = () => {
        const key = `state:${p.result.current}`, q = os.get(key);
        q.onsuccess = () => {
          const v = { ...q.result, kept, slips: slips.map(({ dueIn, ...m }) => ({ ...m, due: d + dueIn })) };
          os.put(v, key).onsuccess = () => ok();
        };
      };
      p.onerror = () => no(p.error);
    };
    r.onerror = () => no(r.error);
  }), [slips, kept] as const);
  await page.reload();
}

async function start(page: Page) {
  await fakeVoice(page);
  await page.goto('/');
  await onboard(page);
  await piece(page, 'a1', 'wr');
  await page.keyboard.press('Escape');
}

test('the notebook lists mistakes, filters by part, and practises the due ones', async ({ page }) => {
  const errs = watchErrors(page);
  await start(page);
  await seedSlips(page, [
    { fen: START, played: ['f2', 'f3'], best: ['e2', 'e4'], box: 2, dueIn: 3 },
    { fen: KNIGHT, played: ['b5', 'd6'], best: ['b5', 'c7'], box: 0, dueIn: 0 }
  ], 4);
  await tab(page, 'मैं').click();
  // The notebook is the first row on Me, with its counts
  const row = page.locator('#main .nb-row');
  await expect(row).toContainText('गलती की कॉपी');
  await expect(row).toContainText('1 आज · 2 कुल');
  await row.click();

  await expect(page.locator('h1')).toHaveText('गलती की कॉपी');
  const items = page.locator('.nb-list li');
  await expect(items).toHaveCount(2);
  // The due one first, tagged today; the other comes back later
  await expect(items.nth(0)).toContainText('आपने: Nd6+ · बेहतर: Nc7+');
  await expect(items.nth(0).locator('.tag')).toHaveText('आज');
  await expect(items.nth(1)).toContainText('3 दिन में फिर');
  await expect(items.nth(1)).toContainText('2/5 सही');
  await expect(page.locator('#main')).toContainText('4 गलतियाँ पक्की हो गईं');

  // The endgame chip leaves only the knight position
  await page.getByRole('button', { name: 'अंत', exact: true }).click();
  await expect(items).toHaveCount(1);
  await expect(items.nth(0)).toContainText('Nd6+');
  await page.getByRole('button', { name: 'सब', exact: true }).click();
  await expect(items).toHaveCount(2);

  // The main button practises the due position
  const go = page.locator('#main button.main');
  await expect(go).toHaveText('आज की 1 दोहराइए');
  await go.click();
  await piece(page, 'b5', 'wn');
  expect(errs).toEqual([]);
});

test('with none due, the notebook button rests', async ({ page }) => {
  await start(page);
  await seedSlips(page, [{ fen: START, played: ['f2', 'f3'], best: ['e2', 'e4'], box: 1, dueIn: 2 }]);
  await tab(page, 'मैं').click();
  await page.locator('#main .nb-row').click();
  await expect(page.locator('#main button.main')).toHaveText('आज कुछ नहीं, बढ़िया!');
  await expect(page.locator('#main button.main')).toBeDisabled();
});

test('Play no longer has the My mistakes tile', async ({ page }) => {
  await start(page);
  await tab(page, 'खेलें').click();
  await expect(page.locator('#main')).not.toContainText('मेरी गलतियाँ');
});
