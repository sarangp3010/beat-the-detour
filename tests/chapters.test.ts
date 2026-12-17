import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { chapterProgress, chapters, hasMedal } from '../src/chapters.ts';
import { boards, continueIndex, decode, encode, play, resume, type Session } from '../src/solo.ts';

function submit(s: Session, moves: number[], dev = false) {
  for (const move of moves) s = play(s, { move }, dev);
  const result = play(s, 'submit', dev);
  assert.equal(result.screen, 'result');
  return result;
}
const perimeter = [14, 13, 12, 8, 4, 0, 1, 2, 3, 7, 11, 15];
const scenic = [11, 15, ...perimeter];

test('chapter boundaries follow campaign milestones and cover every board once', () => {
  assert.deepEqual(
    chapters.map((c) => c.start + 1),
    [1, 11, 16, 31, 36, 48, 51, 56, 81],
  );
  const groups = chapterProgress([], false);
  assert.deepEqual(
    groups.flatMap((c) => c.levels.map((l) => l.board.id)),
    boards.map((b) => b.id),
  );
  assert.equal(groups.flatMap((c) => c.levels).filter((l) => !l.locked).length, 1);
  assert.ok(groups.every((c) => c.completed === 0 && c.medals === 0));
});

test('existing scores earn medals immediately, stale revisions are completed and eligible to retry', () => {
  const old = JSON.parse(encode(resume(boards.slice(0, 16).map((m) => m.shortest))));
  old.completed[2].revision = 'obsolete';
  old.completed[10].best += 2;
  const session = decode(JSON.stringify(old));
  const groups = chapterProgress(session.best, false);
  assert.deepEqual(
    groups.slice(0, 3).map((c) => [c.completed, c.medals]),
    [
      [10, 9],
      [5, 4],
      [1, 1],
    ],
  );
  assert.deepEqual(
    groups
      .flatMap((c) => c.levels)
      .filter((l) => l.needsMedal)
      .map((l) => l.index),
    [2, 10],
  );
  assert.equal(continueIndex(session), 16);
  assert.ok(hasMedal(decode('[12]').best, 0));
  assert.ok(!hasMedal(decode('[12,6]').best, 1));
});

test('a slower win unlocks the next board and watching best route does not earn a medal', () => {
  const result = submit(resume(), scenic);
  const replay = play(result, 'show');
  assert.equal(replay.screen, 'replay');
  const group = chapterProgress(replay.best, false)[0];
  assert.equal(group.medals, 0);
  assert.equal(group.completed, 1);
  assert.ok(group.levels[0].needsMedal);
  assert.ok(!group.levels[1].locked);
  assert.ok(group.levels[2].locked);
  assert.equal(encode(replay), encode(result));
  const perfect = submit(play(play(replay, 'exit'), 'replay'), perimeter);
  assert.ok(hasMedal(perfect.best, 0));
  const worse = submit(play(perfect, 'replay'), scenic);
  const reloaded = decode(encode(worse));
  assert.ok(hasMedal(reloaded.best, 0));
  assert.equal(chapterProgress(reloaded.best, false)[0].levels[0].needsMedal, false);
  assert.equal(continueIndex(reloaded), 1);
});

test('Continue resumes a draft after restart even on a completed level or finished campaign', () => {
  const complete = resume(boards.map((b) => b.shortest));
  assert.equal(continueIndex(complete), boards.length);
  const draft = play(play(complete, { open: 0 }), { move: 14 });
  const list = play(decode(encode(draft)), 'list');
  assert.equal(continueIndex(list), 0);
  assert.deepEqual(play(list, 'continue'), draft);
  assert.equal(
    chapterProgress(list.best, false)
      .flatMap((c) => c.levels)
      .some((l) => l.needsMedal),
    false,
  );
});

test('preview-only wins change neither medals nor Continue, release rejects locked selection', () => {
  const state = play(play(resume(), { move: 14 }), 'list');
  const original = encode(state);
  const levels = chapterProgress(state.best, true).flatMap((c) => c.levels);
  assert.ok(levels.every((l) => !l.locked && !l.needsMedal));
  assert.equal(play(state, { open: 99 }, false), state);
  const result = submit(play(state, { open: 99 }, true), boards[99].examples[0].slice(1), true);
  assert.equal(encode(result), original);
  assert.equal(chapterProgress(result.best, true).at(-1)?.medals, 0);
  assert.equal(continueIndex(result), 0);
  assert.deepEqual(play(play(result, 'list', true), 'continue', true).route, [15, 14]);
});

test('an unlisted shortest route earns its medal only on submission, even after restart', () => {
  const route = [15, 14, 13, 9, 10, 11, 15];
  for (const example of boards[1].examples) assert.notDeepEqual(route, example);
  let state = resume([12]);
  for (const move of route.slice(1)) state = play(state, { move });
  const restored = play(play(decode(encode(state)), 'list'), 'continue');
  assert.deepEqual(restored.route, route);
  assert.equal(hasMedal(restored.best, 1), false);
  const saved = decode(encode(play(restored, 'submit')));
  assert.equal(continueIndex(saved), 2);
  assert.equal(chapterProgress(saved.best, false)[0].medals, 2);
});
