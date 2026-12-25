import { test, expect } from '@playwright/test';
import { rushBoardById } from '../../app/src/rush.ts';

test('Rush solves, skips, times out, advances automatically, and saves its record', async ({ page }) => {
  await page.clock.pauseAt(new Date('2026-12-25T12:00:00Z'));
  await page.goto('/');
  await page.locator('#rushOpen').click();
  await expect(page.locator('input[name="rushDuration"]:checked')).toHaveValue('3');
  await expect(page.locator('input[name="rushPace"]:checked')).toHaveValue('steady');
  await page.getByRole('radio', { name: '1 minute' }).check();
  await page.getByRole('radio', { name: /Sprint/ }).check();
  await page.locator('#rushStart').click();
  await expect(page.locator('#feedback')).toContainText('Ready?');
  await page.clock.runFor(3000);
  const firstId = await page.locator('#board').getAttribute('data-board');
  const first = rushBoardById(firstId!)!;
  await page.locator(`[data-node="${first.depot}"]`).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#streets')).toHaveText('0');
  for (const node of first.examples[0].slice(1)) await page.locator(`[data-node="${node}"]`).click();
  await page.locator(`[data-node="${first.depot}"]`).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#feedback')).toContainText('Perfect route!');
  await expect(page.locator('#rushPoints')).toHaveText('2');
  await page.clock.runFor(900);
  await expect(page.locator('#board')).not.toHaveAttribute('data-board', firstId!);
  await page.locator('#rushSkip').click();
  const thirdId = await page.locator('#board').getAttribute('data-board');
  await page.clock.runFor(25_100);
  await expect(page.locator('#board')).not.toHaveAttribute('data-board', thirdId!);
  await expect(page.locator('#rushSolved')).toHaveText('1');
  await page.clock.runFor(35_000);
  await expect(page.locator('#rushResult')).toBeVisible();
  await expect(page.locator('#rushSummary')).toContainText('2 points · 1 maps solved · 1 perfect routes');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('beat-the-detour.rush-best.v1')!))).toMatchObject({ '1:sprint': 2 });
  expect(await page.evaluate(() => localStorage.getItem('btd.web.campaign'))).toBeNull();
  await page.locator('#rushChange').click();
  await expect(page.locator('#rushBest')).toContainText('2 points');
  await page.reload();
  await page.locator('#rushOpen').click();
  await page.getByRole('radio', { name: '1 minute' }).check();
  await page.getByRole('radio', { name: /Sprint/ }).check();
  await expect(page.locator('#rushBest')).toContainText('2 points');
});

test('Rush keyboard move, Undo, and Reset use the shared route controls', async ({ page }) => {
  await page.clock.pauseAt(new Date('2026-12-25T12:00:00Z'));
  await page.goto('/');
  await page.locator('#rushOpen').click();
  await page.locator('#rushStart').click();
  await page.clock.runFor(3000);
  await expect(page.locator('#rushSkip')).toBeVisible();
  const id = await page.locator('#board').getAttribute('data-board');
  const map = rushBoardById(id!)!;
  const first = map.examples[0][1];
  const delta = first - map.depot;
  const key = delta === 1 ? 'ArrowRight' : delta === -1 ? 'ArrowLeft' : delta > 0 ? 'ArrowDown' : 'ArrowUp';
  await page.locator(`[data-node="${map.depot}"]`).focus();
  await page.keyboard.press(key);
  await expect(page.locator('#streets')).toHaveText('1');
  await page.locator('#undo').click();
  await expect(page.locator('#streets')).toHaveText('0');
  await page.locator(`[data-node="${first}"]`).click();
  await page.locator('#reset').click();
  await expect(page.locator('#streets')).toHaveText('0');
});

test('Rush settings stay usable with keyboard and on a small portrait screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.locator('#rushOpen').click();
  await expect(page.getByRole('dialog', { name: 'Detour Rush' })).toBeVisible();
  await page.locator('input[name="rushDuration"][value="3"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('input[name="rushDuration"]:checked')).toHaveValue('5');
  await page.locator('input[name="rushPace"][value="steady"]').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('input[name="rushPace"]:checked')).toHaveValue('fast');
  await expect(page.locator('#rushBest')).toContainText('Best for these settings');
  const layout = await page.locator('#rushSetup').evaluate((dialog) => {
    const cards = [...dialog.querySelectorAll<HTMLElement>('.rush-option')];
    return {
      fitsScreen: dialog.getBoundingClientRect().width <= innerWidth,
      targetsLargeEnough: cards.every((card) => card.getBoundingClientRect().height >= 44),
    };
  });
  expect(layout).toEqual({ fitsScreen: true, targetsLargeEnough: true });
  await page.locator('#rushStart').click();
  await expect(page.locator('#rushSetup')).not.toBeVisible();
});
