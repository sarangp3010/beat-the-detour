import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { boards, continueIndex, decode, encode, play, resume, score } from '../src/solo.ts';
import { inspect, rejection } from '../src/rules.ts';
import { solve } from '../tools/solver.mjs';

test('opening puzzles allow longer solutions, with quick wins on 5 and 8', () => {
  const detours = [
    [15,14,13,14,15,11,10,9,13,14,15],
    [15,11,10,6,5,6,7,6,5,9,13,14,15],
    [15,14,13,9,5,6,5,4,5,6,10,11,15],
    [15,11,7,6,5,4,8,12,8,9,10,11,15],
    [15,11,7,6,5,1,2,3,2,1,5,9,13,14,15],
    [15,14,10,9,8,12,8,4,5,6,7,11,15],
    [15,14,10,11,7,6,2,6,10,14,15],
    [15,11,7,3,7,11,15,14,13,9,5,4,5,9,13,14,15],
    [15,11,7,6,2,1,2,3,2,1,5,4,8,12,8,9,10,11,15],
  ];
  assert.deepEqual(boards.slice(0,10).map(m=>m.shortest), [12,6,8,10,8,10,10,8,12,14]);
  for (const [i,route] of detours.entries()) {
    const m = boards[i+1];
    assert.equal(score(m,route),route.length-1);
    assert.ok(route.length-1 > m.shortest);
    let s = resume(Array(i+1).fill(null));
    for (const move of route.slice(1)) s=play(s,{move});
    const result=play(s,'submit');
    assert.deepEqual(result.route,route);
    assert.equal(play(result,'submit'),result);
    const reload=decode(encode(result));
    assert.equal(continueIndex(reload),i+2);
    assert.equal(reload.best[i+1],route.length-1);
  }
});

test('an unlisted shortest path is still optimal and survives Try Again', () => {
  const m=boards[1];
  const route=[15,14,13,9,10,11,15];
  const other=[15,14,13,9,13,14,15];
  const path=[route,other].find(r=>!m.examples.some(e=>e.join()===r.join()))!;
  assert.ok(path);
  let state=resume([12]);
  for (const move of path.slice(1)) state=play(state,{move});
  const result=play(state,'submit');
  assert.equal(result.best[1],m.shortest);
  assert.deepEqual(result.route,path);
  assert.equal(encode(play(result,'replay')),encode(result));
});

test('first arrow, pickup, bridge shortcut and spent street matter', () => {
  assert.match(rejection(boards[15],[15],11),/One way/);
  assert.match(rejection(boards[35],[15],11),/closed/);
  assert.deepEqual(inspect(boards[35],[15,14])?.delivered,[]);
  const bridge=boards[47];
  assert.ok(solve({...bridge,bridges:[],closed:['14-15']}).length-1 > bridge.shortest);
  assert.match(rejection(bridge,[15,14],15),/bridge/);
  assert.match(rejection(boards[50],[15,14],15),/already used/);
});

test('revision migration keeps completions, legal draft and unrelated scores', () => {
  const old=JSON.parse(encode(resume(boards.slice(0,48).map(m=>m.shortest))));
  old.completed[1].revision='38b8ec4a18b2d1b2';
  old.completed[15].revision='b9bc8b527f87609c';
  old.draft={...old.completed[15],route:[15,11]};
  old.parked=[{...old.completed[1],route:[15,14]}];
  const migrated=decode(JSON.stringify(old));
  assert.equal(migrated.best.length,48);
  assert.equal(migrated.best[0],12);
  assert.equal(migrated.best[1],null);
  assert.equal(migrated.best[15],null);
  assert.equal(migrated.best[47],boards[47].shortest);
  assert.deepEqual(migrated.route,[15,14]);
  assert.equal(migrated.index,1);
  assert.equal(migrated.parked.length,0);
  assert.deepEqual(decode('[12,12,12]').best,[12,null,null]);
});
