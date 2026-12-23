// Up to four children share one phone: each profile has its own progress, language and nickname.
import { test, expect } from '@playwright/test';
import { fakeVoice, move, piece, state, noOverflow, watchErrors, tab, onTab } from './helpers.ts';

test('two profiles on one phone: add, switch and delete', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  const cont = page.getByRole('button', { name: /गेम जारी रखो/ });

  // First child: a nickname, then one move in a coach game, so a game is saved
  await page.getByRole('button', { name: 'आगे' }).click();
  await page.locator('.opts button').first().click();
  await expect(page.locator('h1')).toHaveText('आपका नाम क्या रखें?');
  await expect(page.getByText('असली नाम की जगह कोई मज़ेदार नाम रखो')).toBeVisible();
  await expect(page.getByLabel('नाम', { exact: true })).not.toHaveValue('');
  await noOverflow(page);
  await page.getByLabel('नाम', { exact: true }).fill('तेज़ घोड़ा');
  await page.getByRole('button', { name: 'आगे' }).click();
  await page.getByRole('button', { name: /शुरू/ }).click();
  await piece(page, 'a1', 'wr');
  await page.keyboard.press('Escape');
  await tab(page, 'खेलो').click();
  await page.getByRole('button', { name: 'नया गेम' }).click();
  await move(page, 'e2', 'e4');
  await expect.poll(async () => (await state(page)).game?.pgn ?? '', { timeout: 20_000 }).toMatch(/1\. e4 \S+/);
  await page.keyboard.press('Escape');

  await tab(page, 'प्रोफ़ाइल').click();
  await expect(page.locator('h1')).toHaveText('तेज़ घोड़ा');
  await expect(page.getByText('ग्राफ़ देखने के लिए')).toBeVisible();
  await noOverflow(page);

  // Second child: its own welcome, in English, as an expert
  await page.getByRole('button', { name: 'नई प्रोफ़ाइल' }).click();
  await expect(page.locator('h1')).toHaveText('कोच किस भाषा में बोले?');
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: /I play well/ }).click();
  await page.getByLabel('Name', { exact: true }).fill('Clever Fox');
  await page.getByRole('button', { name: 'Next' }).click();
  const s = await state(page);
  expect([s.level, s.noHelp, s.rating.value, s.start, s.talk]).toEqual([3, true, 1000, 3, 'less']);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('#board .q')).toHaveCount(64);
  await page.keyboard.press('Escape');
  await onTab(page, 'Home');
  await expect(page.locator('h1')).toHaveText('Hello, Clever Fox');
  await expect(page.getByRole('button', { name: /Continue your game/ })).toHaveCount(0);

  // Back to the first child
  await tab(page, 'Profile').click();
  await page.getByRole('button', { name: 'तेज़ घोड़ा' }).click();
  await expect(page.locator('h1')).toHaveText('नमस्ते, तेज़ घोड़ा');
  await expect(cont).toBeVisible();
  expect((await state(page)).noHelp).toBe(false);

  // It survives a reload
  await page.reload();
  await expect(cont).toBeVisible();

  // Delete the second profile: stay on the first
  await tab(page, 'प्रोफ़ाइल').click();
  await page.getByRole('button', { name: 'Clever Fox' }).click();
  await tab(page, 'Profile').click();
  await page.getByRole('button', { name: 'Edit' }).click();
  await noOverflow(page);
  await page.getByRole('button', { name: 'Delete profile' }).click();
  await page.getByRole('button', { name: 'Yes, erase' }).click();
  await expect(page.locator('h1')).toHaveText('नमस्ते, तेज़ घोड़ा');
  await expect(cont).toBeVisible();
  await tab(page, 'प्रोफ़ाइल').click();
  await expect(page.getByRole('button', { name: 'Clever Fox' })).toHaveCount(0);

  // Edit the name, then delete the only profile: the welcome flow
  await page.getByRole('button', { name: 'बदलो' }).click();
  await page.getByLabel('नाम', { exact: true }).fill('शेर दिल');
  await page.getByRole('button', { name: 'सेव करो' }).click();
  await expect(page.locator('h1')).toHaveText('शेर दिल');
  await page.getByRole('button', { name: 'बदलो' }).click();
  await page.getByRole('button', { name: 'प्रोफ़ाइल मिटाओ' }).click();
  await page.getByRole('button', { name: 'हाँ, मिटा दो' }).click();
  await expect(page.locator('h1')).toHaveText('कोच किस भाषा में बोले?');
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});

test('a profile added by mistake can be cancelled, by button or by Escape (Android back)', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  const cont = page.getByRole('button', { name: /गेम जारी रखो/ });
  const cancel = page.getByRole('button', { name: 'रहने दो' });

  // The first child's own welcome has no cancel: there is nowhere to go back to
  await expect(page.locator('h1')).toHaveText('कोच किस भाषा में बोले?');
  await expect(cancel).toHaveCount(0);
  await page.getByRole('button', { name: 'आगे' }).click();
  await page.locator('.opts button').first().click();
  await page.getByLabel('नाम', { exact: true }).fill('तेज़ घोड़ा');
  await page.getByRole('button', { name: 'आगे' }).click();
  await page.getByRole('button', { name: /शुरू/ }).click();
  await piece(page, 'a1', 'wr');
  await page.keyboard.press('Escape');
  await tab(page, 'खेलो').click();
  await page.getByRole('button', { name: 'नया गेम' }).click();
  await move(page, 'e2', 'e4');
  await expect.poll(async () => (await state(page)).game?.pgn ?? '', { timeout: 20_000 }).toMatch(/1\. e4 \S+/);
  await page.keyboard.press('Escape');
  const pgn = (await state(page)).game.pgn;
  const profileCount = () => page.evaluate(() => new Promise<number>(ok => {
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('profiles'); q.onsuccess = () => ok(q.result.list.length); };
  }));
  const home = async () => {
    await onTab(page, 'होम');
    await expect(page.locator('h1')).toHaveText('नमस्ते, तेज़ घोड़ा');
    await expect(cont).toBeVisible();
    expect((await state(page)).game.pgn).toBe(pgn);
    await expect.poll(profileCount).toBe(1);
  };

  // 1. The cancel button, part way into the new profile's welcome
  await tab(page, 'प्रोफ़ाइल').click();
  await page.getByRole('button', { name: 'नई प्रोफ़ाइल' }).click();
  await expect(page.locator('h1')).toHaveText('कोच किस भाषा में बोले?');
  await page.getByRole('button', { name: 'आगे' }).click();
  await noOverflow(page);
  await cancel.click();
  await home();

  // 2. Escape, which is what Android back does
  await tab(page, 'प्रोफ़ाइल').click();
  await page.getByRole('button', { name: 'नई प्रोफ़ाइल' }).click();
  await expect(page.locator('h1')).toHaveText('कोच किस भाषा में बोले?');
  await page.keyboard.press('Escape');
  await home();
  await tab(page, 'प्रोफ़ाइल').click();
  await expect(page.getByRole('button', { name: 'खिलाड़ी 2' })).toHaveCount(0);
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});

test('at most four profiles on one phone', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.goto('/');
  const welcome = async () => {
    await page.getByRole('button', { name: 'आगे' }).click();
    await page.locator('.opts button').first().click();
    await page.getByRole('button', { name: 'आगे' }).click();
    await page.getByRole('button', { name: /शुरू/ }).click();
    await piece(page, 'a1', 'wr');
    await page.keyboard.press('Escape');
    await tab(page, 'प्रोफ़ाइल').click();
  };
  await welcome();
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'नई प्रोफ़ाइल' }).click();
    await welcome();
  }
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
  const welcome = async (name: string) => {
    await page.getByRole('button', { name: 'आगे' }).click();
    await page.locator('.opts button').first().click();
    await page.getByLabel('नाम', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'आगे' }).click();
    await page.getByRole('button', { name: /शुरू/ }).click();
    await piece(page, 'a1', 'wr');
    await page.keyboard.press('Escape');
  };
  await page.goto('/');
  await welcome('तेज़ घोड़ा');
  await onTab(page, 'होम');
  const before = await list();

  await page.evaluate(() => sessionStorage.setItem('breakLoad', '1'));
  await page.reload();
  await welcome('शेर दिल');
  await tab(page, 'प्रोफ़ाइल').click();
  await expect(page.getByRole('button', { name: 'नई प्रोफ़ाइल' })).toBeDisabled();
  await page.getByRole('button', { name: 'नई प्रोफ़ाइल' }).click({ force: true });
  await page.waitForTimeout(500);
  expect(await list()).toEqual(before);

  await page.evaluate(() => sessionStorage.removeItem('breakLoad'));
  await page.reload();
  await tab(page, 'होम').click();
  await expect(page.locator('h1')).toHaveText('नमस्ते, तेज़ घोड़ा');
});
