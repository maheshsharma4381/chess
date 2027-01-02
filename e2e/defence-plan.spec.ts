// The lessons on defending and planning: each played on a phone from the Learn page to its closing words.
import { test, expect } from '@playwright/test';
import { Chess } from 'chess.js';
import { LESSONS } from '../src/core/lessons.ts';
import { levelOf } from '../src/core/levels.ts';
import { fakeVoice, move, noOverflow, onboard, piece, said, tab, toStage, watchErrors } from './helpers.ts';

for (const id of ['threat', 'fiveways', 'centre', 'escape', 'kingwall', 'worstpiece']) test(`lesson ${id} plays to its end on a phone`, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const errs = watchErrors(page), L = LESSONS[id]!, g = new Chess(L.fen), x = L.text.hi;
  await fakeVoice(page); await page.goto('/'); await onboard(page, 2);
  await page.keyboard.press('Escape');
  await tab(page, 'सीखें').click(); await toStage(page, levelOf(id));
  await page.locator('.steps2').getByRole('button', { name: new RegExp('^' + x.title) }).click();
  let n = 0;
  for (const san of L.line!) {
    const mine = g.turn() === L.side, m = g.move(san);
    if (mine) {
      await expect.poll(async () => (await said(page)).join(' ')).toContain(x.steps[n++]!.slice(0, 25));
      await noOverflow(page);
      if (n === 1 || n === 4) await page.screenshot({ path: `test-results/les-${id}-${n}.png` });
      await move(page, m.from, m.to);
    }
    await piece(page, m.to, m.color + (m.promotion ?? m.piece));
  }
  await expect.poll(async () => (await said(page)).join(' ')).toContain(x.win.slice(0, 25));
  expect(errs).toEqual([]);
});
