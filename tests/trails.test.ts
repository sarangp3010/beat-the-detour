import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { findHint } from '../src/hint.ts';
import { inspect, rejection } from '../src/rules.ts';
import { boards, decode, encode, play, resume, score, type Session } from '../src/solo.ts';

function walk(s: Session, ...moves: number[]) {
  for (const move of moves) s = play(s, { move });
  return s;
}
const start = resume(Array(50).fill(null));
const map = boards[50];

function analyze(s: Session) {
  let blocked = false;
  const search = findHint(boards[s.index], s.route, () => { blocked = true; });
  let step = search.next();
  while (!step.done) step = search.next();
  assert.equal(blocked, 'undo' in step.value);
  return step.value;
}

test('50 allows normal reuse, 51 rejects both directions and restores spent streets', () => {
  const practice = resume(Array(49).fill(null));
  assert.deepEqual(walk(practice, 23, 24, 23).route, [24,23,24,23]);
  const crossed = walk(start,14);
  const restored = decode(encode(crossed));
  assert.deepEqual(restored,crossed);
  assert.equal(walk(restored,15),restored);
  assert.equal(rejection(map,restored.route,15),'You already used this street.');
  const loop = walk(start,11,7,3,2,1,0,4,5,9,8,12,13,9);
  assert.equal(loop.route.length,14);
  assert.equal(walk(loop,8),loop);
  assert.equal(score(map,walk(loop,10,14,15).route),16);
  for (const a of ['undo','reset'] as const) assert.deepEqual(walk(play(restored,a),14), crossed);
  const invalid = JSON.parse(encode(crossed));
  invalid.draft.route.push(15);
  assert.deepEqual(decode(JSON.stringify(invalid)),start);
});

test('invalid taps explain the reason and cost no moves', () => {
  assert.match(rejection(map,start.route,0), /next dot/);
  assert.equal(walk(start,0),start);
  assert.match(rejection(boards[15],[15,14],15),/One way/);
  assert.match(rejection(boards[47],[15,14],15),/bridge/);
});

test('dead end gives minimum undo, with a longer solution still accepted', () => {
  const stuck = walk(start,14,10,11);
  assert.deepEqual(analyze(stuck), { undo:1 });
  assert.deepEqual(analyze(walk(stuck,15)), { undo:2 });
  const restored = play(stuck,'undo');
  assert.ok('next' in analyze(restored));
  const route = walk(restored,9,13,12,8,4,0,1,2,3,7,11,15);
  assert.equal(score(map,route.route),14);
  assert.equal(play(route,'submit').best[50],14);
});

test('8×8 search yields without false dead ends, and restores more than 32 spent streets', () => {
  const board = boards[99];
  const initial = resume(Array(99).fill(null));
  const first = walk(initial,board.examples[0][1]);
  let blocked = false;
  const search = findHint(board,first.route,()=>{blocked=true});
  assert.equal(search.next().done,false);
  assert.equal(blocked,false);
  const later = decode(encode(walk(initial,...board.examples[0].slice(1,43))));
  assert.equal(inspect(board,later.route)?.spent.size,42);
  assert.equal(walk(later,later.route.at(-2)!),later);
  assert.ok('next' in analyze(later));
});

test('all revised shortest routes play legally without street reuse from level 51', () => {
  for (const [index,m] of boards.entries()) {
    if(index<47) continue;
    for (const route of m.examples) {
      const session = walk(resume(Array(index).fill(null)),...route.slice(1));
      assert.deepEqual(session.route,route);
      assert.equal(score(m,session.route),m.shortest);
      if(index>=50) assert.equal(inspect(m,route)?.spent.size,m.shortest);
    }
  }
});
