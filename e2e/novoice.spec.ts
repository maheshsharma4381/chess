// A device with no voice and no microphone: captions show the coach's words and a text box replaces the mic (PRD 6.3).
import { test, expect } from '@playwright/test';
import { noVoice, piece, noOverflow, watchErrors, onTab } from './helpers.ts';

test('works without voice: captions, text box, keyboard play, 360 px', async ({ page }) => {
  const errs = watchErrors(page);
  await noVoice(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();
  // Without a voice the coach's introduction is already written on the screen
  await expect(page.locator('.lead')).toContainText('computer program');
  await noOverflow(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: /^No, I can play/ }).click();
  await page.getByRole('button', { name: 'I know my level', exact: true }).click();
  await page.locator('.opts button').nth(1).click();
  await noOverflow(page);
  await page.getByRole('button', { name: 'Start the first lesson', exact: true }).click();

  // An opening, for its moves from the normal start
  await expect(page.locator('#board')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('nav.tabs').getByRole('button', { name: 'Learn', exact: true }).click();
  await page.locator('.lvl summary', { hasText: 'First tactics' }).click();
  await page.locator('.path').getByRole('button', { name: /^Italian/ }).click();

  // The coach's words appear under the board
  await piece(page, 'e2', 'wp');
  await expect(page.locator('#cap')).not.toBeEmpty({ timeout: 15_000 });
  await noOverflow(page);

  // Keyboard: every square reachable; Enter picks and moves
  await page.locator('#board [data-s=e2]').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#board [data-s=e4]')).toBeFocused();
  await page.keyboard.press('Enter');
  await piece(page, 'e4', 'wp');
  await expect(page.locator('#board [data-s=e4]')).toHaveAttribute('aria-label', /e4, white pawn/);

  // With no microphone the Speak button reads Type and opens a text box, then a typed question
  await page.locator('#tools').getByRole('button', { name: 'Type', exact: true }).click();
  await expect(page.locator('#txt')).toBeVisible();
  await page.locator('#txt').fill('what is the threat');
  await page.keyboard.press('Enter');
  await expect(page.locator('#txt')).toBeHidden();
  await expect(page.locator('#cap')).not.toHaveText('what is the threat', { timeout: 15_000 });

  // In the box, Escape only closes it; the box gives up focus, so the next Escape goes back to the tab the lesson
  // was opened from: Learn
  await page.locator('#tools').getByRole('button', { name: 'Type', exact: true }).click();
  await expect(page.locator('#txt')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#txt')).toBeHidden();
  await expect(page.locator('#txt')).not.toBeFocused();
  await expect(page.locator('#board')).toBeVisible();
  await page.keyboard.press('Escape');
  await onTab(page, 'Learn');
  await noOverflow(page);
  expect(errs.filter(e => !/favicon|puzzles\//.test(e))).toEqual([]);
});
