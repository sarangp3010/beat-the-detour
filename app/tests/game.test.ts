import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { canSubmit, extendRoute, newRoute, streetCount, undoRoute, visitedHouses } from '../src/game.ts';

test('the perimeter is a 12-street completed delivery route', () => {
  let route = newRoute();
  for (const next of [14, 13, 12, 8, 4, 0, 1, 2, 3, 7, 11]) route = extendRoute(route, next);
  assert.equal(streetCount(route), 11);
  assert.equal(visitedHouses(route).length, 3);
  assert.equal(canSubmit(route), false);
  route = extendRoute(route, 15);
  assert.equal(streetCount(route), 12);
  assert.equal(canSubmit(route), true);
});
test('diagonal, skipped, and invalid taps do nothing; repeated streets count', () => {
  const start = newRoute();
  for (const invalid of [10, 7, 16, -1, 14.5]) assert.equal(extendRoute(start, invalid), start);
  let route = extendRoute(start, 14);
  route = extendRoute(route, 15);
  assert.equal(streetCount(route), 2);
});
test('undo removes a first house visit but preserves an earlier visit', () => {
  let route = newRoute();
  for (const next of [14, 13, 12]) route = extendRoute(route, next);
  assert.deepEqual(visitedHouses(route), [12]);
  assert.deepEqual(visitedHouses(undoRoute(route)), []);
  route = extendRoute(extendRoute(route, 13), 12);
  assert.deepEqual(visitedHouses(undoRoute(route)), [12]);
  assert.equal(streetCount(undoRoute(route)), 4);
  assert.deepEqual(undoRoute(newRoute()), newRoute());
});
