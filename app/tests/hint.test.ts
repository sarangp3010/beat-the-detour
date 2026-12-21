import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { shortestPaths } from '../src/solver.ts';
import { findHint } from '../src/hint.ts';
import { boards, encode, play, resume } from '../src/solo.ts';
import { grid, streetCount } from '../src/game.ts';
import { inspect, type Roads } from '../src/rules.ts';

function finish<T>(search: Generator<void, T>): T {
  let result = search.next();
  while (!result.done) result = search.next();
  return result.value;
}

const square: Roads = { rows: 2, columns: 2, depot: 0, houses: [1], streets: grid(2, 2), closed: [] };

test('hint from a detour preserves route, score and campaign save', () => {
  let state = resume();
  for (const move of [14, 13, 12, 13]) state = play(state, { move });
  const saved = encode(state);
  const result = finish(findHint(boards[0], state.route));
  assert.ok('next' in result);
  const route = [...state.route, result.next];
  const flags = inspect(boards[0], route)!.flags;
  const tail = finish(shortestPaths(boards[0], result.next, flags))[0].slice(1);
  assert.equal(tail.length, 9);
  assert.ok(inspect(boards[0], [...route, ...tail])?.complete);
  assert.deepEqual(state.route, [15, 14, 13, 12, 13]);
  assert.equal(streetCount(state.route), 4);
  assert.equal(encode(state), saved);
});

test('a hint cannot go against a one-way street', () => {
  assert.deepEqual(finish(findHint({ ...square, oneWay: [[1, 0]] }, [0])), { next: 2 });
});

test('an early visit requires pickup and a return to the matching house', () => {
  const map = { ...square, parcels: [[3, 1]] };
  assert.deepEqual(finish(findHint(map, [0, 1])), { next: 3 });
  assert.deepEqual(finish(findHint(map, [0, 1, 3])), { next: 1 });
  assert.deepEqual(finish(findHint(map, [0, 1, 3, 1])), { next: 0 });
  assert.deepEqual(finish(findHint(map, [0, 1, 3, 1, 0])), { complete: true });
});

test('a spent bridge forces a detour or the minimum manual undo count', () => {
  const map: Roads = { ...square, bridges: ['0-1'] };
  assert.deepEqual(finish(findHint(map, [0, 1])), { next: 3 });
  const trap: Roads = { ...map, houses: [2], closed: ['2-3'] };
  assert.deepEqual(finish(findHint(trap, [0, 1])), { undo: 1 });
  assert.deepEqual(finish(findHint(trap, [0, 2, 0, 1, 3, 1])), { undo: 3 });
  assert.deepEqual(finish(findHint(trap, [0])), { next: 2 });
});

test('all campaign hints start optimal solutions, and the largest search yields', () => {
  assert.equal(findHint(boards[99], [boards[99].depot]).next().done, false);
  for (const map of boards) {
    const hint = finish(findHint(map, [map.depot]));
    assert.ok('next' in hint);
    const route = [map.depot, hint.next];
    const { flags, spent } = inspect(map, route)!;
    const tail = finish(shortestPaths(map, hint.next, flags, { spent }))[0].slice(1);
    assert.equal(1 + tail.length, map.shortest, map.id);
    assert.ok(inspect(map, [...route, ...tail])?.complete);
  }
});
