import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { boards, decode, encode, play, resume, score, type Session } from '../src/solo.ts';
import { hasMedal } from '../src/chapters.ts';

const level = boards[0];
const perimeter = [15, 14, 13, 12, 8, 4, 0, 1, 2, 3, 7, 11, 15];
const scenic = [15, 11, ...perimeter];

function finish(s: Session, path: number[]) {
  for (const move of path.slice(1)) s = play(s, { move });
  assert.deepEqual(s.route, path);
  return play(s, 'submit');
}

test('14 to 12 after restart keeps both verified routes and awards a medal', () => {
  const first = finish(resume(), scenic);
  assert.equal(first.improvement, undefined);
  const loaded = decode(encode(first));
  const win = finish(play(loaded, { open: 0 }), perimeter);
  assert.equal(win.best[0], 12);
  assert.equal(win.improvement?.previous, 14);
  assert.equal(win.improvement!.previous - win.best[0]!, 2);
  assert.deepEqual(win.improvement?.route, scenic);
  assert.equal(score(level, win.improvement!.route!), 14);
  assert.equal(score(level, win.route), 12);
  assert.ok(hasMedal(win.best, 0));
  for (const action of ['compare', 'show'] as const) {
    const replay = play(win, action);
    assert.equal(replay.screen, action === 'compare' ? 'compare' : 'replay');
    assert.equal(encode(replay), encode(win));
    assert.deepEqual(play(replay, 'exit'), win);
  }
  const next = play(win, 'next');
  assert.equal(next.improvement, undefined);
  const saved = decode(encode(next));
  assert.deepEqual(saved.bestRoutes[level.id], perimeter);
  assert.equal(saved.index, 1);
});

test('an equal reverse route and a slower replay keep the original route', () => {
  let s = finish(resume(), perimeter);
  for (const path of [perimeter.slice().reverse(), scenic]) {
    s = finish(play(s, 'replay'), path);
    assert.equal(s.improvement, undefined);
    assert.equal(play(s, 'compare'), s);
    assert.deepEqual(decode(encode(s)).bestRoutes[level.id], perimeter);
    assert.equal(s.best[0], 12);
  }
});

test('legacy scores and damaged routes show improvement without comparison', () => {
  const data = JSON.parse(encode(finish(resume(), scenic)));
  for (const route of [undefined, perimeter, [15, ...Array(14).fill(15)], ['bad']]) {
    data.completed[0].route = route;
    const s = finish(play(decode(JSON.stringify(data)), { open: 0 }), perimeter);
    assert.equal(s.improvement?.previous, 14);
    assert.equal(s.improvement?.route, undefined);
    assert.equal(play(s, 'compare'), s);
    assert.deepEqual(s.bestRoutes[level.id], perimeter);
  }
  const legacy = finish(play(decode('[14]'), { open: 0 }), perimeter);
  assert.equal(legacy.improvement?.previous, 14);
  assert.equal(play(legacy, 'compare'), legacy);
});

test('records stay with their own level and revision, preview runs cannot replace them', () => {
  const first = finish(resume(), scenic);
  const second = finish(play(first, 'next'), [...boards[1].examples[0]]);
  const data = JSON.parse(encode(second));
  assert.deepEqual(data.completed[0], { id: level.id, revision: level.revision, best: 14, route: scenic });
  data.completed[0].revision = 'old';
  const loaded = decode(JSON.stringify(data));
  assert.equal(loaded.bestRoutes[level.id], undefined);
  assert.deepEqual(loaded.bestRoutes[boards[1].id], boards[1].examples[0]);
  assert.equal(finish(play(loaded, { open: 0 }), perimeter).improvement, undefined);
  const preview = finish(play(second, { open: 99 }, true), [...boards[99].examples[0]]);
  assert.equal(encode(preview), encode(second));
});
