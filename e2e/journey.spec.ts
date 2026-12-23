// The learner's journey from first open to a finished game, ported from prototype/e2e.mjs.
import { test, expect } from '@playwright/test';
import { fakeVoice, lastSaid, move, piece, said, state, noOverflow, watchErrors } from './helpers.ts';

test('welcome, lessons, free game, mistakes, progress and settings', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.goto('/');

  // Welcome: language, level, how to talk
  await expect(page.locator('h1')).toHaveText('कोच किस भाषा में बोले?');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('h1')).toHaveText('Which language should the coach speak?');
  await page.getByRole('button', { name: 'हिंदी' }).click();
  await page.getByRole('button', { name: 'आगे' }).click();
  await page.locator('.opts button').first().click();
  await page.getByRole('button', { name: 'आवाज़ सुनकर देखो' }).click();
  await expect.poll(() => lastSaid(page)).toContain('नमस्ते');
  await page.getByRole('button', { name: /शुरू/ }).click();

  // Board screen shows only the board; the rook lesson
  await piece(page, 'a1', 'wr');
  await expect(page.locator('#tools')).toBeHidden();
  await expect(page.locator('header')).toHaveCount(0);
  await expect.poll(async () => (await said(page)).join(' ')).toContain('ये रूक है');
  for (const [a, b] of [['a1', 'a7'], ['a7', 'd7'], ['d7', 'd3'], ['d3', 'h3'], ['h3', 'h7']] as const) await move(page, a, b);
  await expect(page.locator('h1')).toContainText('सीख लिया', { timeout: 10_000 });
  expect((await state(page)).done.rook).toBe(3);

  // Italian game, then the same from memory
  await page.getByRole('button', { name: 'होम' }).click();
  await page.getByRole('button', { name: /इटैलियन गेम/ }).click();
  const italian = async () => {
    for (const [a, b, sq, p] of [['e2', 'e4', 'e5', 'bp'], ['g1', 'f3', 'c6', 'bn'], ['f1', 'c4', 'c5', 'bb'], ['c2', 'c3', 'f6', 'bn'], ['d2', 'd3', 'd6', 'bp']] as const) {
      await move(page, a, b); await piece(page, sq, p);
    }
    await move(page, 'e1', 'g1');
    await expect(page.locator('h1')).toContainText('सीख लिया', { timeout: 15_000 });
  };
  await italian();
  await page.getByRole('button', { name: 'अब याद से खेलो' }).click();
  await piece(page, 'e2', 'wp');
  await expect(page.locator('#arrow g')).toHaveCount(0);
  await expect.poll(() => lastSaid(page)).toContain('अब बिना तीर');
  await move(page, 'd2', 'd4'); // off the line: the coach takes it back
  await expect(page.locator('#arrow g')).toHaveCount(1, { timeout: 5_000 });
  await italian();
  await expect(page.locator('.tag')).toContainText('1 बार');

  // Back rank mate lesson
  await page.getByRole('button', { name: 'होम' }).click();
  await page.getByRole('button', { name: /आखिरी लाइन की मात/ }).click();
  await move(page, 'd1', 'd8');
  await expect(page.locator('h1')).toContainText('सीख लिया', { timeout: 15_000 });

  // Free game with a clear mistake; it is saved and lands in "My mistakes"
  await page.getByRole('button', { name: 'होम' }).click();
  await page.getByRole('button', { name: /कोच के साथ खेलो/ }).click();
  await move(page, 'e2', 'e4');
  await expect.poll(async () => page.locator('#board i.bp, #board i.bn, #board i.bb').count()).toBeGreaterThan(0);
  await expect(page.locator('#board .q.last')).toHaveCount(2, { timeout: 20_000 });
  await expect.poll(async () => (await state(page)).game?.pgn ?? '', { timeout: 20_000 }).toMatch(/1\. e4 \S+/);

  // "My mistakes": put one known slip in, then fix it (the back rank mate)
  await page.keyboard.press('Escape');
  await page.evaluate(() => new Promise<void>((ok, no) => {
    const r = indexedDB.open('chess-coach', 1);
    r.onsuccess = () => {
      const os = r.result.transaction('kv', 'readwrite').objectStore('kv'), p = os.get('profiles');
      p.onsuccess = () => {
        const key = `state:${p.result.current}`, q = os.get(key);
        q.onsuccess = () => { const v = q.result; v.slips.push({ fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', played: ['d1', 'd2'], best: ['d1', 'd8'], box: 0, due: 0 }); os.put(v, key).onsuccess = () => ok(); };
        q.onerror = () => no(q.error);
      };
      p.onerror = () => no(p.error);
    };
  }));
  await page.reload();
  await page.getByRole('button', { name: /मेरी गलतियाँ/ }).click();
  await piece(page, 'd1', 'wr');
  await move(page, 'd1', 'd8');
  await expect.poll(async () => (await said(page)).some(t => /^(सही|बहुत अच्छे)/.test(t)), { timeout: 20_000 }).toBe(true);
  await expect(page.locator('h1')).toContainText(/सुधार/, { timeout: 15_000 });
  expect((await state(page)).slips[0].box).toBe(1);
  await page.getByRole('button', { name: 'होम' }).click();
  await page.getByRole('button', { name: /गेम जारी रखो/ }).click();
  await piece(page, 'e4', 'wp');

  // Touch outside the board: listening shows the tools
  await page.mouse.click(6, 380);
  await expect(page.locator('#tools')).toBeVisible();
  await page.locator('#tools').getByRole('button', { name: 'होम' }).click();
  await expect(page.getByRole('button', { name: /गेम जारी रखो/ })).toBeVisible();

  // Spoken question through the fake microphone
  await page.getByRole('button', { name: /गेम जारी रखो/ }).click();
  await piece(page, 'e4', 'wp');
  await page.waitForTimeout(800);
  await page.evaluate(() => { (window as unknown as { nextHeard: string }).nextHeard = 'मेरे लिए खतरा क्या है'; });
  const n = (await said(page)).length;
  await page.keyboard.press('Space');
  await expect.poll(async () => (await said(page)).length, { timeout: 20_000 }).toBeGreaterThan(n);
  await page.keyboard.press('Escape');
  await expect(page.locator('.path')).toBeVisible();

  // Progress and settings
  await page.getByRole('button', { name: 'प्रगति' }).click();
  await expect(page.locator('#rep')).toContainText('इस हफ़्ते की चेस रिपोर्ट');
  await noOverflow(page);
  await page.getByRole('button', { name: 'सेटिंग' }).click();
  await page.getByRole('button', { name: 'नीला' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-wood', 'blue');
  await page.getByRole('button', { name: 'फैंटेसी' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-set', 'fantasy');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('h1')).toHaveText('Settings');
  await page.getByRole('button', { name: 'हिंदी' }).click();
  await page.getByRole('button', { name: 'लकड़ी', exact: true }).click();
  expect((await state(page)).wood).toBe('walnut');

  // Phone widths: no sideways scrolling anywhere
  for (const width of [360, 380]) {
    await page.setViewportSize({ width, height: 780 });
    for (const go of ['होम', 'प्रगति', 'सेटिंग']) {
      await page.getByRole('button', { name: go === 'होम' ? 'चेस कोच' : go }).first().click();
      await noOverflow(page);
    }
  }

  // Erase progress goes back to welcome
  await page.getByRole('button', { name: 'प्रगति मिटाओ' }).click();
  await page.getByRole('button', { name: 'हाँ, मिटा दो' }).click();
  await expect(page.locator('h1')).toHaveText('कोच किस भाषा में बोले?');
  await noOverflow(page);

  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});
