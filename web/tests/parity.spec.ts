import {test,expect} from '@playwright/test';
import {boards,encode,resume,play} from '../../app/src/solo.ts';
import {boardOn,choose,rematch,localDate} from '../../app/src/daily.ts';
import {generateChallengeCode} from '../../app/src/challenge.ts';
const move=async(page:any,route:readonly number[])=>{for(const n of route.slice(1))await page.locator(`[data-node="${n}"]`).click()};
test('campaign unlock, saved route, improvement, comparison and practice',async({page})=>{
 await page.goto('/');await page.locator('#play').click();
 const scenic=[15,11,15,...boards[0].examples[1].slice(1)];await move(page,scenic);
 await page.locator('#submit').click();expect((await page.evaluate(()=>JSON.parse(localStorage.getItem('btd.web.campaign')!))).completed[0].best).toBe(14);await page.locator('#skipFinish').click();await expect(page.locator('#score')).toContainText('14 streets');await page.locator('#again').click();
 await move(page,boards[0].examples[1]);await page.reload();await page.locator('#play').click();await expect(page.locator('#streets')).toHaveText('12');
 await page.locator('#submit').click();await page.locator('#skipFinish').click();await expect(page.locator('#target')).toContainText('2 streets saved');await expect(page.locator('#target')).toContainText('Medal');
 await page.getByRole('button',{name:'Compare Routes'}).click();await expect(page.locator('#replayStatus')).toContainText('Step 0');await page.locator('#nextStep').click();await page.locator('#practice').click();await expect(page.locator('#level')).toContainText('Practice');
 await page.locator('[data-node="10"]').click();await page.locator('[data-node="14"]').click();await page.locator('#undo').click();await expect(page.locator('#streets')).toHaveText('2');
 await page.locator('#levelsOpen').click();await expect(page.locator('#chapterList')).toContainText('🏅 1');await expect(page.locator('#chapterList')).toContainText('▶ 2');
});
test('late single-use level and daily challenge agree with mobile data',async({page})=>{
 const seeded=resume(boards.slice(0,50).map(b=>b.shortest));
 await page.addInitScript(value=>localStorage.setItem('btd.web.campaign',value),encode(seeded));await page.goto('/');await page.locator('#play').click();await expect(page.locator('#level')).toContainText('Level 51');
 const path=boards[50].examples[0];await page.locator(`[data-node="${path[1]}"]`).click();await page.locator(`[data-node="${path[0]}"]`).click();await expect(page.locator('#feedback')).toContainText('already used');await expect(page.locator('#streets')).toHaveText('1');
 await move(page,path.slice(1));await page.locator('#submit').click();await page.locator('#skipFinish').click();await expect(page.locator('#score')).toContainText(`${boards[50].shortest} streets`);await page.locator('#result .close').click();
 await page.locator('#challenge').click();const base=boardOn('2026-12-20'),edge=choose(base,base.examples[0])!,m=rematch(base,edge);await page.locator('#code').fill(generateChallengeCode(m,edge,m.shortest,m.examples[0]));await page.locator('#entry form button').click();await expect(page.locator('#board')).toHaveAttribute('data-board',base.id);await expect(page.locator('#board').locator(`[data-barrier="${edge}"]`)).toHaveCount(1);
 await move(page,m.examples[0]);await page.locator('#submit').click();await expect(page.locator('#score')).toContainText(`${m.shortest} streets`);
});
test('daily detour survives reload in both rounds and uses the rematch optimum',async({page})=>{
 const base=boardOn(localDate());
 await page.goto('/');await page.locator('#dailyOpen').click();await page.locator('#dailyChoices button').first().click();
 await move(page,base.examples[0].slice(0,3));await page.reload();await page.locator('#dailyOpen').click();await page.locator('#dailyChoices button').first().click();await expect(page.locator('#streets')).toHaveText('2');
 await move(page,base.examples[0].slice(2));await page.locator('#submit').click();
 const edge=choose(base,base.examples[0])!,detour=rematch(base,edge);
 await expect(page.locator('#target')).toContainText(edge);await page.getByRole('button',{name:'Play the Detour'}).click();
 await page.locator(`[data-node="${detour.examples[0][1]}"]`).click();await page.reload();await page.locator('#dailyOpen').click();await page.locator('#dailyChoices button').first().click();
 await expect(page.locator('#streets')).toHaveText('1');await expect(page.locator('#board').locator(`[data-barrier="${edge}"]`)).toHaveCount(1);
 await move(page,detour.examples[0].slice(1));await page.locator('#submit').click();
 await expect(page.locator('#score')).toContainText(`${base.shortest}`);await expect(page.locator('#target')).toContainText(`Shortest: ${detour.shortest}`);
 await page.getByRole('button',{name:'Show Best Route · Round 1'}).click();await expect(page.locator('#board')).toHaveAttribute('data-board',base.id);await page.locator('#exitReplay').click();
 await page.getByRole('button',{name:'Show Best Route · Round 2'}).click();await expect(page.locator('#board').locator(`[data-barrier="${edge}"]`)).toHaveCount(1);
});
test('hint does not move, and zoomed late board pans without drawing',async({page})=>{
 const seeded=resume(boards.slice(0,99).map(b=>b.shortest));
 await page.addInitScript(value=>localStorage.setItem('btd.web.campaign',value),encode(seeded));await page.goto('/');await page.locator('#play').click();
 await expect(page.locator('#level')).toContainText('Level 100');await page.locator('#hint').click();await expect(page.locator('#streets')).toHaveText('0');
 await expect(page.locator('[data-hint="true"]')).toHaveCount(1,{timeout:10000});
 const before=await page.locator('#board').boundingBox();await page.locator('#zoomIn').click();const after=await page.locator('#board').boundingBox();expect(after!.width).toBeGreaterThan(before!.width);
 await page.locator('#pan').click();await page.locator('#board').click({position:{x:20,y:20}});await expect(page.locator('#streets')).toHaveText('0');
 await page.locator('#pan').click();await page.locator(`[data-node="${boards[99].examples[0][1]}"]`).click();await expect(page.locator('#streets')).toHaveText('1');
});
test('practice branch finishes at 14 without changing the 12-street record',async({page})=>{
 const perimeter=boards[0].examples[1];
 await page.goto('/');await page.locator('#play').click();await move(page,perimeter);await page.locator('#submit').click();
 await page.getByRole('button',{name:'Show Best Route'}).click();await page.locator('#nextStep').click();await page.locator('#practice').click();
 for(const n of [10,14,...perimeter.slice(2)])await page.locator(`[data-node="${n}"]`).click();
 await expect(page.locator('#streets')).toHaveText('14');await page.locator('#submit').click();
 await expect(page.locator('#score')).toContainText('14 streets');await expect(page.locator('#target')).toContainText('progress unchanged');
 await page.getByRole('button',{name:'Back to Replay'}).click();await expect(page.locator('#replayStatus')).toContainText('Step 1/12');
 await page.locator('#practice').click();await page.getByRole('button',{name:'Try From Start'}).click();await expect(page.locator('#streets')).toHaveText('0');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('btd.web.campaign')!));expect(saved.completed[0].best).toBe(12);
});
test('chapter map opens all 100 levels without changing normal progress',async({page})=>{
 await page.goto('/');await page.locator('#levelsOpen').click();
 await expect(page.locator('#chapterList section button')).toHaveCount(100);
 await expect(page.getByRole('button',{name:'Level 1, available'})).toBeEnabled();
 await expect(page.getByRole('button',{name:'Level 100, practice'})).toBeEnabled();
 await page.getByRole('button',{name:'Level 100, practice'}).click();
 await expect(page.locator('#level')).toHaveText('Level 100 of 100');
 expect(await page.evaluate(()=>localStorage.getItem('btd.web.campaign'))).toContain('"completed":[]');
 await page.locator('#levelsOpen').click();await page.locator('#continue').click();
 await expect(page.locator('#level')).toHaveText('Level 1 of 100');
 await page.locator('#levelsOpen').click();
 await page.locator('#needsMedal').check();await expect(page.locator('#chapterList')).toContainText('No completed levels need a medal yet.');
});
test('local Levels URL refreshes and Continue restores a browser-saved route',async({page})=>{
 await page.goto('/levels/');await expect(page.locator('#levels')).toBeVisible();
 await page.reload();await expect(page.locator('#levels')).toBeVisible();
 await page.getByRole('button',{name:'Level 1, available'}).click();
 await page.locator(`[data-node="${boards[0].examples[1][1]}"]`).click();
 await page.goto('/levels/');await page.locator('#continue').click();
 await expect(page.locator('#streets')).toHaveText('1');
});
