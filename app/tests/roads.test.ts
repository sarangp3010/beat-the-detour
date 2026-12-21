import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { boards, decode, encode, play, resume, score, type Session } from '../src/solo.ts';
import { inspect } from '../src/rules.ts';
import { validate } from '../tools/solver.mjs';
function start(level: number) {
  return resume(Array(level - 1).fill(null));
}
function walk(s: Session, ...moves: number[]) {
  for (const move of moves) s = play(s, { move });
  return s;
}
test('one-way streets reject reverse travel without appending a move', () => {
  const s = walk(start(16), 14);
  assert.equal(walk(s, 15), s);
  assert.equal(inspect(boards[15], [15, 14, 15]), null);
  assert.equal(play(s, 'submit'), s);
});
test('a premature delivery needs a second visit after the pickup', () => {
  const m = boards[35];
  const early = walk(start(36), 14, 13, 12);
  assert.deepEqual(inspect(m, early.route)?.delivered, []);
  assert.deepEqual(inspect(m, early.route)?.picked, [12]);
  const returned = walk(early, 13, 14);
  assert.deepEqual(inspect(m, returned.route)?.delivered, [14]);
  assert.deepEqual(inspect(m, play(returned, 'undo').route)?.delivered, []);
});
test('spent bridges reject both directions until undone or reset', () => {
  const crossed = walk(start(48), 14);
  assert.equal(walk(crossed, 15), crossed);
  const loop = walk(crossed, 10, 11, 15);
  assert.equal(walk(loop, 14), loop);
  for (const a of ['undo', 'reset'] as const) {
    const fresh = play(crossed, a);
    assert.deepEqual(inspect(boards[47], fresh.route)?.used, []);
    assert.deepEqual(walk(fresh, 14), crossed);
  }
});
test('draft restores history, pickups and spent streets including Continue from list', () => {
  const s = walk(start(57), 44, 43, 42, 35, 28, 21);
  const restored = decode(encode(play(s, 'list')));
  assert.deepEqual(restored, s);
  assert.deepEqual(play(play(restored, 'list'), 'continue'), s);
  assert.equal(walk(restored, 28), restored);
  const undone = play(restored, 'undo');
  const flags = inspect(boards[56], undone.route);
  assert.deepEqual(flags?.used, []);
  assert.deepEqual(flags?.picked, [28]);
  assert.deepEqual(walk(undone, 21), s);
  assert.deepEqual(play(undone, 'undo'), walk(start(57), 44, 43, 42, 35));
  assert.deepEqual(decode(encode(play(restored, 'reset'))), start(57));
});
test('versioned saves retain unlocks and invalidate changed scores and stale or illegal drafts', () => {
  const migrated = decode(JSON.stringify(boards.map((m) => m.shortest)));
  assert.equal(migrated.best.length, 100);
  assert.equal(migrated.best[0], 12);
  assert.equal(migrated.best[15], null);
  assert.equal(migrated.screen, 'list');
  const s = walk(start(57), 44, 43, 42, 35, 28, 21);
  const data = JSON.parse(encode(s));
  data.completed[0].best = 12;
  data.completed[0].revision = 'obsolete';
  data.draft.route.push(28);
  assert.deepEqual(decode(JSON.stringify(data)), start(57));
  data.draft.route.pop();
  data.draft.revision = 'obsolete';
  assert.deepEqual(decode(JSON.stringify(data)), start(57));
});
test('read-only replay preserves submission, best and stored progress for every level', () => {
  for (const [i, m] of boards.entries()) {
    const complete = walk(start(i + 1), ...m.examples[0].slice(1));
    assert.equal(complete.best.length, i);
    const result = play(complete, 'submit');
    const saved = encode(result);
    const replay = play(result, 'show');
    assert.equal(replay.screen, 'replay');
    for (const path of m.examples) {
      assert.equal(score(m, path), m.shortest);
      assert.equal(walk(replay, ...path), replay);
    }
    assert.equal(play(replay, 'reset'), replay);
    assert.equal(encode(replay), saved);
    assert.deepEqual(play(replay, 'exit'), result);
  }
});
test('validator rejects duplicate examples and illegal special roads', () => {
  const m = boards[0];
  assert.throws(() => validate([{ ...m, examples: [m.examples[0], m.examples[0]] }]), /duplicate/);
  assert.throws(() => validate([{ ...m, oneWay: [[0, 1]], bridges: ['0-1'] }]), /special/);
  assert.throws(() => validate([{ ...m, parcels: [[0, 3]] }]), /parcels/);
});
test('lessons and their next two levels isolate the new rule', () => {
  const names = ['oneWay', 'parcels', 'bridges'] as const;
  [16, 36, 48].forEach((level, i) => {
    for (const m of boards.slice(level - 1, level + 2))
      assert.deepEqual(
        names.filter((k) => m[k]?.length),
        [names[i]],
      );
  });
});

test('switching levels, solving an earlier puzzle and replaying keeps the pending route', () => {
  const draft = walk(start(57), 44, 43, 42, 35, 28, 21);
  const earlier = play(play(draft, 'list'), { open: 0 });
  assert.deepEqual(decode(encode(earlier)), draft);
  const finished = play(walk(earlier, ...boards[0].examples[0].slice(1)), 'submit');
  const solution = play(finished, 'show');
  assert.equal(encode(solution), encode(finished));
  for (const state of [
    decode(encode(solution)),
    play(play(solution, 'exit'), 'next'),
    play(play(finished, 'list'), 'continue'),
  ]) {
    const restored = decode(encode(state));
    assert.equal(restored.index, 56);
    assert.deepEqual(restored.route, draft.route);
    assert.deepEqual(restored.best, finished.best);
    assert.equal(walk(restored, 28), restored);
  }
});

test('multiple in-progress levels survive relaunch and reset is local to one level', () => {
  const first = walk(start(57), 44, 43, 42, 35, 28, 21);
  const second = walk(play(play(first, 'list'), { open: 0 }), 14, 13);
  const reloaded = decode(encode(second));
  assert.deepEqual(reloaded, second);
  assert.deepEqual(decode(encode(play(reloaded, 'reset'))), first);
  const back = play(play(reloaded, 'list'), { open: 56 });
  assert.deepEqual(back.route, first.route);
  assert.deepEqual(play(play(back, 'list'), { open: 0 }), second);
});

test('only unchanged layouts retain previous opening migrations', () => {
  const revisions = [
    [37, '433ddb499ee67db0', 22],
    [62, 'd9dcf629e4c49fdd', 26],
    [65, '6646507ed678815b', 32],
    [93, 'f1d10d69c5fc8302', 46],
  ] as const;
  for (const [level, revision, best] of revisions) {
    const index = level - 1;
    const data = JSON.parse(encode(start(100)));
    delete data.parked;
    Object.assign(data.completed[index], { revision, best });
    const m = boards[index];
    const route = [m.depot, { 37: 22, 62: 3, 65: 40, 93: 18 }[level]];
    data.draft = { id: m.id, revision, route };
    const migrated = decode(JSON.stringify(data));
    if (level !== 37) {
      assert.equal(migrated.best[index], null);
      assert.equal(migrated.index, 99);
      assert.equal(migrated.best.length, 99);
      continue;
    }
    assert.equal(migrated.best[index], best);
    assert.equal(migrated.index, index);
    assert.deepEqual(migrated.route, route);
  }
});
