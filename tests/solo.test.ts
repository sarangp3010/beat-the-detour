import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { boards, decode, encode, play, resume, score, type Session } from '../src/solo.ts';
import { endpoints, extendRoute, grid, street } from '../src/game.ts';

import { validate, canonical, solve } from '../tools/solver.mjs';
const paths = validate(boards).map((route) => route.slice(1));
paths[0] = [14, 13, 12, 8, 4, 0, 1, 2, 3, 7, 11, 15];
function finish(s: Session, path: number[]) {
  for (const move of path) s = play(s, { move });
  assert.deepEqual(s.route, [boards[s.index].depot, ...path]);
  return play(s, 'submit');
}
test('fresh start, selection, completion and restart on every board', () => {
  let state = decode(null);
  assert.equal(state.index, 0);
  assert.equal(state.screen, 'map');
  assert.equal(boards.length, 100);
  for (const [i, path] of paths.entries()) {
    const list = play(state, 'list');
    assert.equal(play(list, { open: i + 1 }), list);
    state = play(list, { open: i });
    assert.equal(state.index, i);
    assert.equal(play(state, 'submit'), state);
    state = finish(state, path);
    assert.equal(state.screen, 'result');
    assert.equal(state.best[i], boards[i].shortest);
    const restored = decode(encode(state));
    assert.deepEqual(restored.best, state.best);
    assert.equal(restored.index, Math.min(i + 1, 99));
    if (i < 99) {
      state = play(state, 'next');
      assert.deepEqual(state, restored);
    } else {
      assert.equal(restored.screen, 'list');
      for (let open = 0; open < 100; open++) assert.equal(play(restored, { open }).index, open);
    }
  }
});
test('replays improve but never overwrite a better result', () => {
  const longer = [11, 15, ...paths[0]];
  const initial = finish(resume(), longer);
  assert.deepEqual(initial.best, [14]);
  const better = finish(play(initial, 'replay'), paths[0]);
  assert.deepEqual(better.best, [12]);
  assert.deepEqual(finish(play(better, 'replay'), longer).best, [12]);
});
test('every fixed closure rejects both directions and cannot be scored', () => {
  for (const [i, map] of boards.entries()) {
    for (const edge of map.closed) {
      assert.ok(map.streets.includes(edge));
      const [a, b] = endpoints(edge);
      for (const [from, to] of [
        [a, b],
        [b, a],
      ]) {
        assert.deepEqual(extendRoute([from], to, map.closed, map), [from]);
      }
      const route = [map.depot, ...paths[i]];
      const pos = route.findIndex((n) => n === a || n === b);
      if (pos >= 0) {
        route.splice(pos + 1, 0, route[pos] === a ? b : a, route[pos]);
        assert.equal(score(map, route), null);
      }
    }
  }
});
test('score rejects jumps, invalid starts and missed houses', () => {
  for (const route of [
    [15, 0, 3, 12, 15],
    [0, 1, 2, 3, 7, 11, 15, 14, 13, 12, 13, 14, 15],
    [15, 11, 15],
  ])
    assert.equal(score(boards[0], route), null);
});
test('campaign sizes and meaningful late closures', () => {
  for (const [i, m] of boards.entries()) {
    const n = [15, 35, 47, 50].includes(i)
      ? 4
      : [48, 49, 51, 52].includes(i)
        ? 5
        : i < 10
          ? 4
          : i < 30
            ? 5
            : i < 55
              ? 6
              : i < 80
                ? 7
                : 8;
    assert.equal(m.columns, n);
    assert.equal(m.rows, n);
    assert.equal(!!m.singleUse, i >= 50);
    if (i < 51) assert.equal(m.streets.length, 2 * n * (n - 1));
    if (i >= 55 && m.closed.length) assert.ok(solve({ ...m, closed: [] }).length - 1 < m.shortest);
  }
  assert.equal(boards[0].shortest, 12);
  assert.deepEqual(boards[10].closed, []);
});
test('reject malformed, unreachable, reflected or rotated levels and incorrect scores', () => {
  const m = boards[0];
  for (const changes of [
    { houses: [0, 0] },
    { depot: 16 },
    { closed: ['3-4'] },
    { streets: ['0-2'] },
    { closed: ['0-1', '0-4'] },
    { shortest: 14 },
  ]) {
    assert.throws(() => validate([{ ...m, ...changes }]));
  }
  for (const transform of [
    (i: number) => Math.floor(i / 4) * 4 + 3 - (i % 4),
    (i: number) => 4 * (i % 4) + 3 - Math.floor(i / 4),
  ]) {
    const copy = { ...m, id: boards[1].id, depot: transform(m.depot), houses: m.houses.map(transform) };
    assert.equal(canonical(m), canonical(copy));
    assert.throws(() => validate([m, copy]), /duplicate/);
  }
});
test('rectangular street data prevents row wrap and missing roads', () => {
  const map = { rows: 5, columns: 8, depot: 39, streets: grid(5, 8).filter((e) => e !== street(39, 38)) };
  assert.deepEqual(extendRoute([39], 31, [], map), [39, 31]);
  for (const [from, to] of [
    [39, 38],
    [31, 32],
    [39, 40],
    [39, 35],
  ])
    assert.deepEqual(extendRoute([from], to, [], map), [from]);
});

test('grid transitions ease in while delivery order still changes the optimum', () => {
  for (const end of [10, 30, 55, 80]) {
    const previous = boards[end - 2];
    const finale = boards[end - 1];
    const intro = boards[end];
    assert.ok(finale.shortest <= previous.shortest + 4);
    assert.ok(intro.shortest <= finale.shortest + 2);
    assert.ok(intro.houses.length <= finale.houses.length);
    assert.ok(intro.closed.length <= finale.closed.length);
    for (const level of [finale, intro]) {
      const costs = level.houses
        .map((h) => solve(level, h))
        .filter(Boolean)
        .map((path) => path.length - 1);
      assert.equal(Math.min(...costs), level.shortest);
      assert.ok(Math.max(...costs) > level.shortest);
    }
  }
});

test('a slower replay preserves the best and the next unfinished level on relaunch', () => {
  let s = resume();
  for (let i = 0; i < 3; i++) {
    s = finish(s, paths[i]);
    if (i < 2) s = play(s, 'next');
  }
  const replay = play(s, 'replay');
  const worse = finish(replay, [paths[2][0], boards[2].depot, ...paths[2]]);
  const next = decode(encode(worse));
  assert.equal(next.best[2], boards[2].shortest);
  assert.equal(next.index, 3);
  assert.deepEqual(next.route, [boards[3].depot]);
});
