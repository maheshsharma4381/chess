// The learner's journey from first open to a finished game, ported from prototype/e2e.mjs.
import { test, expect } from '@playwright/test';
import { fakeVoice, lastSaid, move, piece, said, state, noOverflow, watchErrors, tab, onTab, onboard, freshGame, friendGame, openRow, resumeGame, toStage } from './helpers.ts';

test('welcome, lessons, free game, mistakes, profile and settings', async ({ page }) => {
  const errs = watchErrors(page);
  await fakeVoice(page);
  await page.goto('/');

  // Welcome: the coach, the language switch, then the level
  await expect(page.locator('h1')).toHaveText('मैं महेश सर, आपका चेस कोच');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('h1')).toHaveText('I am Coach Mahesh, your chess coach');
  await page.getByRole('button', { name: 'हिंदी' }).click();
  await noOverflow(page);
  await onboard(page);

  // Board screen: the board, the coach under it and its buttons; the rook lesson
  await piece(page, 'a1', 'wr');
  await expect(page.locator('#tools')).toBeVisible();
  // On a computer the tabs stay, as a rail beside the board; on a phone the board has the whole screen
  await expect(page.locator('nav.tabs')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('nav.tabs')).toBeHidden();
  await page.setViewportSize({ width: 1100, height: 760 });
  await expect.poll(async () => (await said(page)).join(' ')).toContain('ये रूक है');
  for (const [a, b] of [['a1', 'a7'], ['a7', 'd7'], ['d7', 'd3'], ['d3', 'h3'], ['h3', 'h7']] as const) await move(page, a, b);
  await expect(page.locator('h1')).toContainText('सीख लिया', { timeout: 10_000 });
  expect((await state(page)).done.rook).toBe(3);
  await expect(page.getByRole('heading', { name: 'नया बैज!' })).toBeVisible();
  // The new badge comes before the buttons, so a child sees it before tapping on
  expect(await page.locator('.hero ul.newb, .hero .row').evaluateAll(els => els.map(e => e.className))).toEqual(['newb', 'row']);

  // Italian game, then the same from memory
  await tab(page, 'सीखें').click();
  // The heading comes first and gets focus, so a screen reader starts above the stage and the Games tile
  await expect(page.locator('#main h1')).toBeFocused();
  expect(await page.locator('#main h1, #main .tile').evaluateAll(els => els.map(e => e.tagName))).toEqual(['H1', 'BUTTON']);
  // A later stage is closed, not locked
  await toStage(page, 3);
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
  await tab(page, 'सीखें').click();
  await toStage(page, 3);
  await page.getByRole('button', { name: /आखिरी लाइन की मात/ }).click();
  await move(page, 'd1', 'd8');
  await expect(page.locator('h1')).toContainText('सीख लिया', { timeout: 15_000 });

  // Free game with a clear mistake; it is saved and lands in the mistake notebook
  await tab(page, 'खेलें').click();
  await freshGame(page);
  await move(page, 'e2', 'e4');
  await expect.poll(async () => page.locator('#board i.bp, #board i.bn, #board i.bb').count()).toBeGreaterThan(0);
  await expect(page.locator('#board .q.last')).toHaveCount(2, { timeout: 20_000 });
  await expect.poll(async () => (await state(page)).game?.pgn ?? '', { timeout: 20_000 }).toMatch(/1\. e4 \S+/);

  // The mistake notebook (Me): put one known slip in, then fix it (the back rank mate)
  await page.keyboard.press('Escape');
  await onTab(page, 'खेलें'); // back to the tab the game was started from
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
  await tab(page, 'मैं').click();
  await page.locator('#main .nb-row').click();
  await page.getByRole('button', { name: 'आज की 1 दोहराइए', exact: true }).click();
  await piece(page, 'd1', 'wr');
  await move(page, 'd1', 'd8');
  await expect.poll(async () => (await said(page)).some(t => /^(सही|बहुत अच्छे)/.test(t)), { timeout: 20_000 }).toBe(true);
  await expect(page.locator('h1')).toContainText(/सुधार/, { timeout: 15_000 });
  expect((await state(page)).slips[0].box).toBe(1);
  await resumeGame(page);
  await piece(page, 'e4', 'wp');

  // The way back is always there, one tap; a beginner's class has a small game, never this one
  await page.locator('#tools').getByRole('button', { name: 'वापस: खेलें', exact: true }).click();
  await tab(page, 'आज').click();
  await expect(page.locator('.cls-steps')).not.toContainText('अपना खेल जारी रखें');

  // Spoken question through the fake microphone
  await resumeGame(page);
  await piece(page, 'e4', 'wp');
  await page.waitForTimeout(800);
  await page.evaluate(() => { (window as unknown as { nextHeard: string }).nextHeard = 'मेरे लिए खतरा क्या है'; });
  const n = (await said(page)).length;
  await page.keyboard.press('Space');
  await expect.poll(async () => (await said(page)).length, { timeout: 20_000 }).toBeGreaterThan(n);
  await page.keyboard.press('Escape');
  await onTab(page, 'खेलें');

  // Profile (the weekly report) and settings
  await tab(page, 'मैं').click();
  await openRow(page, 'मेरी रिपोर्ट');
  await expect(page.locator('#rep')).toContainText('इस हफ़्ते की चेस रिपोर्ट');
  await noOverflow(page);
  await page.getByRole('button', { name: 'सेटिंग' }).click();
  await page.getByRole('button', { name: 'आवाज़ सुनकर देखो' }).click();
  await expect.poll(() => lastSaid(page)).toContain('नमस्ते');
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
    for (const go of ['आज', 'मैं']) {
      await tab(page, go).click();
      await noOverflow(page);
    }
    await page.getByRole('button', { name: 'सेटिंग' }).click();
    await noOverflow(page);
  }

  // Erase progress goes back to welcome
  await page.getByRole('button', { name: 'प्रगति मिटाओ' }).click();
  await page.getByRole('button', { name: 'हाँ, मिटा दो' }).click();
  await expect(page.locator('h1')).toHaveText('मैं महेश सर, आपका चेस कोच');
  await noOverflow(page);

  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});

const newLearner = async (page: import('@playwright/test').Page) => {
  await fakeVoice(page);
  await page.goto('/');
  await onboard(page);
  await piece(page, 'a1', 'wr');
  await page.keyboard.press('Escape');
  await onTab(page, 'आज');
};

test('360 px: every tab fits, and its last item clears the tab bar', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await newLearner(page);
  for (const name of ['आज', 'सीखें', 'खेलें', 'मैं']) {
    await tab(page, name).click();
    await onTab(page, name);
    await noOverflow(page);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const gap = await page.evaluate(() =>
      document.querySelector('nav.tabs')!.getBoundingClientRect().top - document.querySelector('#main')!.lastElementChild!.getBoundingClientRect().bottom);
    expect(gap, name).toBeGreaterThanOrEqual(0);
  }
});

test('a friend game keeps White at the bottom, and back goes to the Play tab', async ({ page }) => {
  await newLearner(page);
  await tab(page, 'खेलें').click();
  await page.getByText('और विकल्प').click();
  await page.getByRole('switch', { name: /बिना मदद खेलो/ }).click();
  await expect(page.getByRole('switch', { name: /बिना मदद खेलो/ })).toHaveAttribute('aria-checked', 'true');
  expect((await state(page)).noHelp).toBe(true);
  await page.locator('.chip').click();
  await page.getByRole('button', { name: 'मुश्किल' }).click();
  expect((await state(page)).level).toBe(2);
  await friendGame(page);
  const first = page.locator('#board .q').first();
  await expect(first).toHaveAttribute('data-s', 'a8');
  await move(page, 'e2', 'e4');
  await move(page, 'e7', 'e5'); // the friend moves Black without the board turning
  await piece(page, 'e5', 'bp');
  await expect(first).toHaveAttribute('data-s', 'a8');
  await page.keyboard.press('Escape');
  await onTab(page, 'खेलें');
});
