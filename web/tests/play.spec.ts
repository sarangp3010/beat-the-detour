import { test, expect } from '@playwright/test';
import { generateChallengeCode } from '../../app/src/challenge.ts';
import { boardOn, choose, rematch } from '../../app/src/daily.ts';
import { boards } from '../../app/src/solo.ts';
const path = boards[0].examples[1].slice(1);

for (const [width, height] of [
  [1440, 900],
  [390, 844],
  [320, 640],
]) {
  test('complete the perimeter at ' + width + 'px', async ({ browser }) => {
    const mobile = width < 600;
    const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const press = (id: string) => (mobile ? page.locator(id).tap() : page.locator(id).click());
    await expect(page.locator('#play')).toBeInViewport();
    await press('#help');
    await expect(page.locator('#guide')).toBeVisible();
    await press('#gotit');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await press('#play');
    await expect(page.locator('#submit')).toBeInViewport({ ratio: 1 });
    const move = (n: number) => press('[data-node="' + n + '"]');
    await move(0);
    await expect(page.locator('#feedback')).toContainText('next dot');
    await expect(page.locator('#streets')).toHaveText('0');
    await move(11);
    await press('#undo');
    await expect(page.locator('#streets')).toHaveText('0');
    await move(11);
    await press('#reset');
    await expect(page.locator('#submit')).toBeDisabled();
    for (const n of path) await move(n);
    await expect(page.locator('#streets')).toHaveText('12');
    await expect(page.locator('#houses')).toHaveText('3 / 3');
    await press('#submit');
    await expect(page.locator('#outcome')).toHaveText('Perfect route!');
    await press('#again');
    await expect(page.locator('#streets')).toHaveText('0');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.close();
  });
}
test('keyboard-only perimeter, undo and longer score', async ({ page }) => {
  await page.goto('/');
  await page.locator('#play').focus();
  const key = (name: string) => page.keyboard.press(name);
  await key('Enter');
  await page.locator('[data-node="15"]').focus();
  await key('Enter');
  await expect(page.locator('#streets')).toHaveText('0');
  await expect(page.locator('#submit')).toBeDisabled();
  await key('ArrowUp');
  await key('Backspace');
  for (const direction of ['Left', 'Up', 'Right', 'Down'])
    for (let step = 0; step < 3; step++) await key('Arrow' + direction);
  await expect(page.locator('#streets')).toHaveText('12');
  await page.locator('[data-node="15"]').focus();
  await key('Enter');
  await expect(page.locator('#outcome')).toHaveText('Perfect route!');
  await page.locator('#again').click();
  await key('ArrowUp');
  await key('ArrowDown');
  for (const direction of ['Left', 'Up', 'Right', 'Down'])
    for (let step=0;step<3;step++) await key('Arrow'+direction);
  await page.locator('#submit').focus();
  await key('Enter');
  await expect(page.locator('#score')).toHaveText('14 streets · Shortest: 12');
  await expect(page.locator('#outcome')).toHaveText('Deliveries complete!');
});
test('drag traverses adjacent dots', async ({ page }) => {
  await page.goto('/');
  await page.locator('#play').click();
  for (const i of [15, 12]) {
    const box = (await page.locator('[data-node="' + i + '"]').boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
    if (i === 15) await page.mouse.down();
  }
  await page.mouse.up();
  await expect(page.locator('#streets')).toHaveText('3');
});
test('open a mobile BMDv1 challenge and finish the same rematch', async ({ page }) => {
  const base = boardOn('2026-12-20'),
    edge = choose(base, base.examples[0])!,
    map = rematch(base, edge);
  const code = generateChallengeCode(map, edge, map.shortest, map.examples[0]);
  await page.goto('/');
  await page.locator('#challenge').click();
  await page.locator('#code').fill('BMDv1:wrong');
  await page.locator('form button').click();
  await expect(page.locator('#error')).toContainText('complete');
  await page.locator('#code').fill(code);
  await page.locator('form button').click();
  const board = page.locator('#board');
  await expect(board).toHaveAttribute('data-board', base.id);
  await expect(board).toHaveAttribute('data-revision', base.revision);
  await expect(board.locator('[data-barrier="' + edge + '"]')).toHaveCount(1);
  for (const i of map.examples[0].slice(1)) await board.locator('[data-node="' + i + '"]').click();
  await page.locator('#submit').click();
  await expect(page.locator('#outcome')).toHaveText('Perfect route!');
  console.log('Mobile challenge', base.id, base.revision, edge, map.shortest);
});
