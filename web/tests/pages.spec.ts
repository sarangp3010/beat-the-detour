import { test, expect } from '@playwright/test';
import { boards } from '../../app/src/solo.ts';
import { boardOn, localDate } from '../../app/src/daily.ts';

test.skip(process.env.PUBLIC_BASE !== '/beat-the-detour/', 'Run with npm run test:pages');

test('repository-path Levels loads and refreshes without login, then plays Level 1', async ({ page }) => {
  await page.goto('/beat-the-detour/levels/');
  await expect(page.locator('#levels')).toBeVisible();
  await expect(page.locator('#chapterList section button')).toHaveCount(100);
  await expect(page.locator('#levelsOpen')).toHaveAttribute('href', '/beat-the-detour/levels/');
  await page.reload();
  await expect(page.locator('#levels')).toBeVisible();
  await page.getByRole('button', { name: 'Level 1, available' }).click();
  for (const node of boards[0].examples[1].slice(1)) await page.locator(`[data-node="${node}"]`).click();
  await page.locator('#submit').click();
  await expect(page.locator('#score')).toContainText('12 streets');
  await expect(page.locator('#outcome')).toHaveText('Perfect route!');
});

test('repository-path build opens Level 100 and today’s Daily board', async ({ page }) => {
  await page.goto('/beat-the-detour/levels/');
  await page.getByRole('button', { name: 'Level 100, practice' }).click();
  await expect(page.locator('#board')).toHaveAttribute('data-board', boards[99].id);
  await page.goto('/beat-the-detour/');
  await page.locator('#dailyOpen').click();
  await expect(page.locator('#dailyChoices button').first()).toContainText(boardOn(localDate()).id);
});
