import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateChallengeCode } from '../../app/src/challenge.ts';
import { rotation, catalog, rematch, boardOn, bundledCalendar } from '../../app/src/daily.ts';
import type { Street } from '../../app/src/game.ts';
import { openChallenge } from '../src/challenge.ts';

test('published dates stay pinned and 50 new Daily boards fill the next dates', () => {
  assert.equal(rotation.length, 14);
  assert.equal(new Set(rotation.map((board) => board.id)).size, 14);
  assert.equal(catalog.length, 64);
  const entries = bundledCalendar.assignments;
  assert.equal(entries.length, 61);
  assert.deepEqual(entries.slice(0, 11).map((entry) => entry.boardId), rotation.slice(0, 11).map((board) => board.id));
  assert.equal(new Set(entries.slice(11).map((entry) => entry.boardId)).size, 50);
  for (const entry of entries) assert.equal(boardOn(entry.date).revision, entry.revision);
  assert.equal(boardOn('2027-02-12'), rotation[5]);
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
  const newer = catalog[63], edge = Object.keys(newer.options)[0] as Street;
  const map = rematch(newer, edge);
  const code = generateChallengeCode(map, edge, map.shortest, map.examples[0]);
  assert.equal(openChallenge(code).map.id, newer.id);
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
