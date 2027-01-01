// Up to four children share one phone: each profile has its own progress, language and nickname.
import { test, expect } from '@playwright/test';
import { fakeVoice, move, piece, state, noOverflow, watchErrors, tab, onTab, onboard, rename, freshGame, openRow } from './helpers.ts';

test('two profiles on one phone: add, switch and delete', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  // The first child's own class: a beginner's, at the first piece
  const cont = page.locator('.idea h2', { hasText: 'रूक' });

  // First child: no name is asked; a fun name is given, changed later on Profile. Then one move in a coach game.
  await onboard(page);
  await piece(page, 'a1', 'wr');
  await page.keyboard.press('Escape');
  await tab(page, 'मैं').click();
  const fun = (await page.locator('h1').textContent()) ?? '';
  expect(fun.trim()).not.toBe('');
  await rename(page, 'तेज़ घोड़ा');
  await tab(page, 'खेलें').click();
  await freshGame(page);
  await move(page, 'e2', 'e4');
  await expect.poll(async () => (await state(page)).game?.pgn ?? '', { timeout: 20_000 }).toMatch(/1\. e4 \S+/);
  await page.keyboard.press('Escape');

  await tab(page, 'मैं').click();
  await expect(page.locator('h1')).toHaveText('तेज़ घोड़ा');
  // An unfinished game is not rated yet: no rating row
  await expect(page.locator('summary', { hasText: 'गेम रेटिंग' })).toHaveCount(0);
  await noOverflow(page);

  // Second child: its own welcome, in English, as an expert
  await openRow(page, /प्रोफ़ाइलें|Profiles on this phone/);
  await page.getByRole('button', { name: 'नई प्रोफ़ाइल' }).click();
  await expect(page.locator('h1')).toHaveText('मैं महेश सर, आपका चेस कोच');
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: /^No, I can play/ }).click();
  await page.getByRole('button', { name: 'I know my level', exact: true }).click();
  await page.getByRole('button', { name: /I play well/ }).click();
  await page.getByRole('button', { name: 'Start the first lesson', exact: true }).click();
  await expect(page.locator('#board .q')).toHaveCount(64);
  const s = await state(page);
  expect([s.level, s.noHelp, s.rating.value, s.start, s.talk]).toEqual([3, true, 1000, 3, 'less']);
  await page.keyboard.press('Escape');
  await onTab(page, 'Today');
  // The new profile got a fun name of its own, not the first child's
  await tab(page, 'Me').click();
  await expect(page.locator('h1')).not.toHaveText(fun);
  await expect(page.locator('h1')).not.toHaveText('तेज़ घोड़ा');
  await rename(page, 'Clever Fox');
  await tab(page, 'Today').click();
  await expect(page.locator('h1')).toHaveText('Hello, Clever Fox');
  await expect(page.locator('.cls-steps').getByRole('button', { name: /Continue your game/ })).toHaveCount(0);

  // Back to the first child
  await tab(page, 'Me').click();
  await openRow(page, /प्रोफ़ाइलें|Profiles on this phone/);
  await page.getByRole('button', { name: 'तेज़ घोड़ा' }).click();
  await expect(page.locator('h1')).toHaveText('नमस्ते, तेज़ घोड़ा');
  await expect(cont).toBeVisible();
  expect((await state(page)).noHelp).toBe(false);
  expect((await state(page)).game.pgn).toMatch(/1\. e4/);

  // It survives a reload
  await page.reload();
  await expect(cont).toBeVisible();

  // Delete the second profile: stay on the first
  await tab(page, 'मैं').click();
  await openRow(page, /प्रोफ़ाइलें|Profiles on this phone/);
  await page.getByRole('button', { name: 'Clever Fox' }).click();
  await tab(page, 'Me').click();
  await page.getByRole('button', { name: 'Edit' }).click();
  await noOverflow(page);
  await page.getByRole('button', { name: 'Delete profile' }).click();
  await page.getByRole('button', { name: 'Yes, erase' }).click();
  await expect(page.locator('h1')).toHaveText('नमस्ते, तेज़ घोड़ा');
  await expect(cont).toBeVisible();
  await tab(page, 'मैं').click();
  await openRow(page, /प्रोफ़ाइलें|Profiles on this phone/);
  await expect(page.getByRole('button', { name: 'Clever Fox' })).toHaveCount(0);

  // Edit the name, then delete the only profile: the welcome flow
  await page.getByRole('button', { name: 'बदलो' }).click();
  await page.getByLabel('नाम', { exact: true }).fill('शेर दिल');
  await page.getByRole('button', { name: 'सेव करो' }).click();
  await expect(page.locator('h1')).toHaveText('शेर दिल');
  await page.getByRole('button', { name: 'बदलो' }).click();
  await page.getByRole('button', { name: 'प्रोफ़ाइल मिटाओ' }).click();
  await page.getByRole('button', { name: 'हाँ, मिटा दो' }).click();
  await expect(page.locator('h1')).toHaveText('मैं महेश सर, आपका चेस कोच');
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});

test('a profile added by mistake can be cancelled, by button or by Escape (Android back)', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  // The first child's own class: a beginner's, at the first piece
  const cont = page.locator('.idea h2', { hasText: 'रूक' });
  const cancel = page.getByRole('button', { name: 'रहने दो' });

  // The first child's own welcome has no cancel: there is nowhere to go back to
  await expect(page.locator('h1')).toHaveText('मैं महेश सर, आपका चेस कोच');
  await expect(cancel).toHaveCount(0);
  await page.getByRole('button', { name: 'शुरू करें', exact: true }).click();
  await expect(cancel).toHaveCount(0);
  await page.getByRole('button', { name: /^नहीं, मुझे खेलना आता है/ }).click();
  await page.getByRole('button', { name: 'मुझे अपना स्तर पता है', exact: true }).click();
  await page.locator('.opts button').first().click();
  await page.getByRole('button', { name: 'पहला सबक शुरू करें', exact: true }).click();
  await piece(page, 'a1', 'wr');
  await page.keyboard.press('Escape');
  await rename(page, 'तेज़ घोड़ा');
  await tab(page, 'खेलें').click();
  await freshGame(page);
  await move(page, 'e2', 'e4');
  await expect.poll(async () => (await state(page)).game?.pgn ?? '', { timeout: 20_000 }).toMatch(/1\. e4 \S+/);
  await page.keyboard.press('Escape');
  const pgn = (await state(page)).game.pgn;
  const profileCount = () => page.evaluate(() => new Promise<number>(ok => {
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('profiles'); q.onsuccess = () => ok(q.result.list.length); };
  }));
  const home = async () => {
    await onTab(page, 'आज');
    await expect(page.locator('h1')).toHaveText('नमस्ते, तेज़ घोड़ा');
    await expect(cont).toBeVisible();
    expect((await state(page)).game.pgn).toBe(pgn);
    await expect.poll(profileCount).toBe(1);
  };

  // 1. The cancel button, on the first step and on the level step of the new profile's welcome
  await tab(page, 'मैं').click();
  await openRow(page, /प्रोफ़ाइलें|Profiles on this phone/);
  await page.getByRole('button', { name: 'नई प्रोफ़ाइल' }).click();
  await expect(page.locator('h1')).toHaveText('मैं महेश सर, आपका चेस कोच');
  await expect(cancel).toBeVisible();
  await page.getByRole('button', { name: 'शुरू करें', exact: true }).click();
  await noOverflow(page);
  await cancel.click();
  await home();

  // 2. Escape, which is what Android back does
  await tab(page, 'मैं').click();
  await openRow(page, /प्रोफ़ाइलें|Profiles on this phone/);
  await page.getByRole('button', { name: 'नई प्रोफ़ाइल' }).click();
  await expect(page.locator('h1')).toHaveText('मैं महेश सर, आपका चेस कोच');
  await page.keyboard.press('Escape');
  await home();
  await tab(page, 'मैं').click();
  await openRow(page, /प्रोफ़ाइलें|Profiles on this phone/);
  await expect(page.getByRole('button', { name: 'खिलाड़ी 2' })).toHaveCount(0);
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});

test('at most four profiles on one phone', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.goto('/');
  const welcome = async () => {
    await onboard(page);
    await piece(page, 'a1', 'wr');
    await page.keyboard.press('Escape');
    await tab(page, 'मैं').click();
  };
  await welcome();
  for (let i = 0; i < 3; i++) {
    await openRow(page, /प्रोफ़ाइलें|Profiles on this phone/);
  await page.getByRole('button', { name: 'नई प्रोफ़ाइल' }).click();
    await welcome();
  }
  await openRow(page, /प्रोफ़ाइलें|Profiles on this phone/);
  await expect(page.getByRole('button', { name: 'नई प्रोफ़ाइल' })).toBeDisabled();
  await expect(page.getByText('एक फ़ोन पर 4 प्रोफ़ाइल तक')).toBeVisible();
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});

test('progress that cannot be read is not written over, nor is the pointer to it', async ({ page }) => {
  await fakeVoice(page);
  // While the flag is set, reading any profile's state fails; the profile list still reads.
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('breakLoad')) return;
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (k) {
      if (String(k).startsWith('state:')) throw new DOMException('broken');
      return get.call(this, k);
    };
  });
  const list = () => page.evaluate(() => new Promise<unknown>(ok => {
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('profiles'); q.onsuccess = () => ok(q.result); };
  }));
  const welcome = async () => {
    await onboard(page);
    await piece(page, 'a1', 'wr');
    await page.keyboard.press('Escape');
  };
  await page.goto('/');
  await welcome();
  await rename(page, 'तेज़ घोड़ा');
  await tab(page, 'आज').click();
  await expect(page.locator('h1')).toHaveText('नमस्ते, तेज़ घोड़ा');
  const before = await list();

  await page.evaluate(() => sessionStorage.setItem('breakLoad', '1'));
  await page.reload();
  await welcome();
  await tab(page, 'मैं').click();
  await openRow(page, /प्रोफ़ाइलें|Profiles on this phone/);
  await expect(page.getByRole('button', { name: 'नई प्रोफ़ाइल' })).toBeDisabled();
  await page.getByRole('button', { name: 'नई प्रोफ़ाइल' }).click({ force: true });
  await page.waitForTimeout(500);
  expect(await list()).toEqual(before);

  await page.evaluate(() => sessionStorage.removeItem('breakLoad'));
  await page.reload();
  await tab(page, 'आज').click();
  await expect(page.locator('h1')).toHaveText('नमस्ते, तेज़ घोड़ा');
});
