import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { boards, canOpen, continueIndex, decode, encode, play, resume, type Action } from '../src/solo.ts';

test('release blocks locked levels and development opens all boards', () => {
  const start = resume();
  boards.forEach((_, open) => {
    assert.equal(canOpen(open, start.best, false), open === 0);
    if (open) assert.equal(play(start, { open }, false), start);
    assert.equal(play(start, { open }, true).index, open);
  });
  assert.equal(play(start, { open: boards.length }, true), start);
});

test('test runs preserve drafts, scores and Continue through submission and replay', () => {
  const start = play(resume([12]), { move: boards[1].examples[0][1] });
  const saved = encode(start);
  let state = start;
  function send(action: Action) {
    state = play(state, action, true);
    assert.equal(encode(state), saved);
    assert.equal(continueIndex(state), 1);
    assert.deepEqual(state.best, [12]);
  }
  for (const open of [15, 35, 60, 99]) {
    send('list');
    send({ open });
    assert.equal(state.index, open);
    for (const move of boards[open].examples[0].slice(1)) send({ move });
    send('submit');
    assert.equal(state.screen, 'result');
    send('show');
    send('exit');
    send(open === 99 ? 'replay' : 'next');
    assert.equal(state.index, Math.min(open + 1, 99));
  }
  send('list');
  send('continue');
  assert.deepEqual(state, start);
  assert.deepEqual(decode(encode(state)), start);
});

test('earned levels still save normally in development', () => {
  let state = resume();
  for (const move of boards[0].examples[0].slice(1)) state = play(state, { move }, true);
  state = play(state, 'submit', true);
  assert.deepEqual(decode(encode(state)).best, [12]);
  assert.equal(continueIndex(state), 1);
});
