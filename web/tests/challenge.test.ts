import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateChallengeCode } from '../../app/src/challenge.ts';
import { rotation, rematch, boardOn } from '../../app/src/daily.ts';
import type { Street } from '../../app/src/game.ts';
import { openChallenge } from '../src/challenge.ts';

test('all 14 Daily boards appear once per rotation and then repeat', () => {
  assert.equal(rotation.length, 14);
  assert.equal(new Set(rotation.map((board) => board.id)).size, 14);
  const dates = Array.from({ length: 28 }, (_, offset) =>
    new Date(Date.UTC(2026, 11, 13 + offset)).toISOString().slice(0, 10));
  const ids = dates.map((date) => boardOn(date).id);
  assert.deepEqual(ids.slice(0, 14), rotation.map((board) => board.id));
  assert.deepEqual(ids.slice(14), ids.slice(0, 14));
});

test('mobile codes reproduce the board, revision, barricade and verified score for every rematch', () => {
  let n = 0;
  for (const base of rotation)
    for (const edge of Object.keys(base.options) as Street[]) {
      const map = rematch(base, edge);
      const code = generateChallengeCode(map, edge, map.shortest, map.examples[0]);
      assert.deepEqual(openChallenge(code), { map, closedStreet: edge, targetScore: map.shortest });
      assert.equal(openChallenge('Beat my Daily Detour! Use code: ' + code).closedStreet, edge);
      n++;
    }
  assert.equal(n, 450);
});
test('reject wrong revision, forged scores, mismatched barriers and illegal paths', () => {
  const base = rotation[0],
    edge = Object.keys(base.options)[0] as Street;
  const m = rematch(base, edge);
  const good = generateChallengeCode(m, edge, m.shortest, m.examples[0]);
  for (const bad of [
    'bad',
    good.replace(':' + m.revision + ':', ':obsolete:'),
    good.replace(edge, '98-99'),
    good + ',15',
    good + ',oops',
    generateChallengeCode(m, edge, 1, m.examples[0]),
  ])
    assert.throws(() => openChallenge(bad));
});
