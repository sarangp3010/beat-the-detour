import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { rejection } from '../src/rules.ts';
import {
  advanceRush, createRush, readRushBests, reconcileRush, rushBestKey, rushBoard,
  rushOrder, rushPool, saveRushBest, type RushState,
} from '../src/rush.ts';

const t = 1_800_000_000_000;
const steady = { duration: 1 as const, pace: 'steady' as const };
const fast = { duration: 1 as const, pace: 'fast' as const };
const sprint = { duration: 1 as const, pace: 'sprint' as const };
function active(settings = steady, order = ['solo-002', 'solo-003', 'solo-005']) {
  return reconcileRush(createRush(settings, t, 4, order), t + 3000);
}
function walk(s: RushState, moves: readonly number[], start = t + 3001) {
  return moves.reduce((state, move, index) => advanceRush(state, { move }, start + index), s);
}

test('curated tier order is unique, shuffled within tiers, and begins with easy maps', () => {
  assert.equal(new Set(rushPool).size, rushPool.length);
  assert.equal(rushPool.length, 24);
  assert.deepEqual(rushOrder(123), rushOrder(123));
  assert.notDeepEqual(rushOrder(123), rushOrder(124));
  assert.equal(new Set(rushOrder(123)).size, 24);
  for (const id of rushOrder(123).slice(0, 8)) assert(['solo-002','solo-003','solo-004','solo-005','solo-006','solo-008','daily-01','daily-08'].includes(id));
});
test('a normal solve gets one point and any equally short route gets two', () => {
  const s = active();
  const map = rushBoard(s);
  const neighbor = map.streets.flatMap((edge) => edge.split('-').map(Number)).find((i) =>
    i !== map.depot && !rejection(map, [map.depot], i) && !rejection(map, [map.depot, i], map.depot));
  assert.notEqual(neighbor, undefined);
  const longer = walk(s, [neighbor!, map.depot, ...map.examples[0].slice(1)]);
  const normal = advanceRush(longer, 'submit', t + 4000);
  assert.equal(normal.points, 1);
  assert.equal(normal.solved, 1);
  assert.equal(normal.perfect, 0);
  assert.equal(advanceRush(normal, 'submit', t + 4001), normal);
  const best = advanceRush(walk(active(), map.examples[0].slice(1)), 'submit', t + 4000);
  assert.equal(best.points, 2);
  assert.equal(best.perfect, 1);
  assert.equal(best.route.length - 1, map.shortest);
  const otherBest = advanceRush(walk(active(), map.examples[1].slice(1)), 'submit', t + 4000);
  assert.equal(otherBest.points, 2);
});
test('skip, fast expiry, deadline submission, and delayed callbacks count each map once', () => {
  const s = active({ duration: 3, pace: 'fast' });
  const skipped = advanceRush(s, 'skip', t + 3001);
  assert.equal(skipped.skipped, 1);
  assert.equal(skipped.index, 1);
  assert.equal(skipped.route.length, 1);
  const expired = advanceRush(skipped, 'tick', skipped.mapDeadline!);
  assert.equal(expired.skipped, 2);
  assert.equal(expired.index, 2);
  const staleTap = advanceRush(skipped, { move: rushBoard(skipped).examples[0][1] }, skipped.mapDeadline!);
  assert.equal(staleTap.index, 2);
  assert.equal(staleTap.route.length, 1);
  assert.equal(advanceRush(expired, 'tick', expired.mapDeadline! + 1).skipped, 3);
  const exactly = walk(active(fast), rushBoard(s).examples[0].slice(1));
  const denied = advanceRush(exactly, 'submit', exactly.mapDeadline!);
  assert.equal(denied.points, 0);
  assert.equal(denied.skipped, 1);
  const accepted = advanceRush(exactly, 'submit', exactly.mapDeadline! - 1);
  assert.equal(accepted.points, 2);
  const delayed = reconcileRush(active(sprint), t + 3000 + 25_000 * 2 + 1);
  assert.equal(delayed.skipped, 2);
  assert.equal(delayed.index, 2);
});
test('overall expiry wins during drawing, countdown, and acknowledgement', () => {
  const s = active();
  const drawnAtDeadline = advanceRush(s, { move: rushBoard(s).examples[0][1] }, s.runDeadline);
  assert.equal(drawnAtDeadline.phase, 'done');
  assert.equal(drawnAtDeadline.endReason, 'time');
  assert.equal(drawnAtDeadline.skipped, 1);
  assert.equal(drawnAtDeadline.route.length, 1);
  assert.equal(advanceRush(s, 'submit', s.runDeadline).points, 0);
  const solved = advanceRush(walk(s, rushBoard(s).examples[0].slice(1)), 'submit', s.runDeadline - 100);
  assert.equal(solved.phase, 'ack');
  const ended = reconcileRush(solved, s.runDeadline);
  assert.equal(ended.phase, 'done');
  assert.equal(ended.points, 2);
  assert.equal(ended.skipped, 0);
  assert.equal(reconcileRush(createRush(steady, t), t + 1000).phase, 'countdown');
  const wokeLate = reconcileRush(active(sprint), t + 70_000);
  assert.equal(wokeLate.phase, 'done');
  assert.equal(wokeLate.skipped, 3);
});
test('acknowledgement loads a new clean board, pool exhaustion ends, and bests persist by settings', () => {
  const s = active(steady, ['solo-002', 'solo-003']);
  const submitted = advanceRush(walk(s, rushBoard(s).examples[0].slice(1)), 'submit', t + 4000);
  const next = reconcileRush(submitted, submitted.ackUntil!);
  assert.equal(next.index, 1);
  assert.equal(next.route.length, 1);
  assert.equal(next.phase, 'playing');
  const done = advanceRush(next, 'skip', submitted.ackUntil! + 1);
  assert.equal(done.phase, 'done');
  assert.equal(done.endReason, 'pool');
  assert.equal(done.skipped, 1);
  const saved = saveRushBest({}, done);
  assert.equal(saved[rushBestKey(steady)], 2);
  const restored = readRushBests(JSON.stringify(saved));
  assert.equal(restored['1:steady'], 2);
  assert.equal(saveRushBest(restored, { ...done, points: 1 })['1:steady'], 2);
  assert.equal(saveRushBest(restored, { ...done, settings: fast, points: 3 })['1:fast'], 3);
  assert.deepEqual(readRushBests('{bad'), {});
  assert.deepEqual(saveRushBest(restored, next), restored);
});
