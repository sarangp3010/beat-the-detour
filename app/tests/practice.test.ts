import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { branch, practiceMove } from '../src/practice.ts';
import { boards, continueIndex, encode, play, resume } from '../src/solo.ts';
import { inspect, rejection } from '../src/rules.ts';
import { hasMedal } from '../src/chapters.ts';
import { startStroke } from '../src/draw.ts';

const level = boards[0];
const perimeter = [15, 14, 13, 12, 8, 4, 0, 1, 2, 3, 7, 11, 15];

test('practice takes over either comparison route or a solution without changing a parked draft or record', () => {
  let s = resume([16]);
  s = play(s, { move: 11 });
  s = play(s, { open: 0 });
  for (const move of [11, 15, ...perimeter.slice(1)]) s = play(s, { move });
  s = play(play(s, 'submit'), 'replay');
  for (const move of perimeter.slice(1)) s = play(s, { move });
  s = play(s, 'submit');
  const snapshot = encode(s);
  const compare = play(s, 'compare');
  const previous = compare.improvement!.route!;
  assert.deepEqual(branch(level, previous, 1).route, [15, 11]);
  assert.deepEqual(branch(level, level.examples[0], 1).route, [15, 11]);
  let attempt = branch(level, compare.route, 1);
  assert.deepEqual(attempt.route, [15, 14]);
  for (const move of [10, 14, ...perimeter.slice(2)]) attempt = practiceMove(attempt, { move });
  const result = practiceMove(attempt, 'submit');
  assert.equal(result.total, 14);
  assert.equal(practiceMove(result, 'undo'), result);
  assert.equal(encode(compare), snapshot);
  assert.equal(compare.best[0], 12);
  assert.ok(hasMedal(compare.best, 0));
  assert.equal(continueIndex(compare), 1);
  const normal = play(play(compare, 'exit'), 'replay');
  assert.deepEqual(normal.route, [15]);
  assert.equal(encode(normal), snapshot);
  assert.deepEqual(play(normal, 'continue').route, [15, 11]);
});

test('practice can beat the record without awarding a medal or unlocking a level', () => {
  let s = resume();
  for (const move of [11, 15, ...perimeter.slice(1)]) s = play(s, { move });
  const replay = play(play(s, 'submit'), 'show');
  const saved = encode(replay);
  const p = branch(level, level.examples[0], 11);
  assert.equal(practiceMove(practiceMove(p, { move: 15 }), 'submit').total, 12);
  assert.equal(hasMedal(replay.best, 0), false);
  assert.deepEqual(replay.best, [14]);
  assert.equal(encode(replay), saved);
});

test('multi-street drawing, single Undo and Reset respect the fixed prefix', () => {
  const p = branch(level, perimeter, 1);
  assert.equal(practiceMove(p, 'submit'), p);
  assert.equal(practiceMove(p, 'undo'), p);
  const moves = startStroke(level, p.route).trace(-2, 0).moves;
  const drawn = moves.reduce((s, move) => practiceMove(s, { move }), p);
  assert.deepEqual(drawn.route, [15, 14, 13, 12]);
  const undone = practiceMove(drawn, 'undo');
  assert.deepEqual(undone.route, [15, 14, 13]);
  assert.deepEqual(practiceMove(undone, 'undo'), p);
  assert.deepEqual(practiceMove(drawn, 'reset'), p);
});

test('Level 57 inherits its parcel, delivery and used street. Level 48 inherits its spent bridge', () => {
  const m = boards[56];
  const p = branch(m, m.examples[0], 5);
  const status = inspect(m, p.route)!;
  assert.deepEqual(status.picked, [28]);
  assert.deepEqual(status.delivered, [35]);
  assert.match(rejection(m, p.route, 35), /already used/);
  assert.equal(practiceMove(p, { move: 35 }), p);
  assert.equal(practiceMove(p, { move: 21 }).route.length, 7);
  const bridge = branch(boards[47], [15, 14], 1);
  assert.match(rejection(bridge.map, bridge.route, 15), /spent/);
  assert.equal(practiceMove(bridge, { move: 15 }), bridge);
  assert.throws(() => branch(level, [15, 0], 1));
});
