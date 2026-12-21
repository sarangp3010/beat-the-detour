import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { canClose, start, street, streets, streetCount, update, winner, sourcePlayer, type GameState } from '../src/game.ts';

const perimeter = [14,13,12,8,4,0,1,2,3,7,11,15];
const detour = [14,10,9,13,12,8,4,0,1,2,3,7,11,15];
const edge = street(13,14);
function submit(state: GameState, moves: number[]) {
  for (const move of moves) state = update(state,{move});
  return update(state,'submit');
}
function handoff(state: GameState) {
  assert.equal(state.stage,'pass');
  assert.deepEqual(state.route,[15]);
  assert.equal(update(state,{move:11}),state);
  const next=update(state,'ready');
  assert.notEqual(next.first,next.route);
  assert.deepEqual(next.route,[15]);
  return next;
}

test('two rounds, private handoffs, shared closure, independent routes and clean restart',()=>{
  const first=submit(start('play'),perimeter);
  const reveal=submit(handoff(first),detour);
  assert.equal(reveal.stage,'choose');
  assert.deepEqual(reveal.rounds[0].map(streetCount),[12,14]);
  assert.equal(winner(reveal.rounds[0]),1);
  assert.equal(update(reveal,{select:street(10,9)}),reveal);
  assert.equal(update(reveal,'confirm'),reveal);
  const preview=update(reveal,{select:edge});
  assert.equal(preview.closed,undefined);
  const rematch=update(preview,'confirm');
  assert.equal(rematch.closed,edge);
  const second=handoff(submit(rematch,detour));
  assert.equal(second.closed,edge);
  const result=submit(second,[...detour].reverse().slice(1).concat(15));
  assert.equal(result.stage,'results');
  assert.deepEqual(result.rounds.map(pair=>pair.map(streetCount)),[[12,14],[14,14]]);
  assert.equal(winner(result.rounds[1]),null);
  assert.deepEqual(update(result,'duel'),start('play'));
  assert.deepEqual(update(result,'solo'),start());
  for(const [state,steps,to] of [[rematch,[14],13],[second,[14,10,9,13],14]] as const){
    let at=state;
    for(const move of steps) at=update(at,{move});
    assert.deepEqual(update(at,{move:to}).route,[15,...steps]);
  }
});

test('tie gives Player 2 the choice from Player 1’s route',()=>{
  const other=[11,10,14,13,12,8,4,0,1,2,3,7,11,15];
  const tie=submit(handoff(submit(start('play'),detour)),other);
  assert.equal(winner(tie.rounds[0]),null);
  assert.equal(sourcePlayer(tie.rounds[0]),1);
  assert.equal(update(tie,{select:edge}),tie);
  assert.equal(update(tie,{select:street(9,10)}).preview,'9-10');
});

test('Player 2 wins and only their streets are eligible',()=>{
  const reveal=submit(handoff(submit(start('play'),detour)),perimeter);
  assert.equal(winner(reveal.rounds[0]),2);
  assert.equal(update(reveal,{select:edge}).preview,edge);
  assert.equal(update(reveal,{select:street(9,10)}),reveal);
});

test('reject a closure that would isolate house 0 on a reduced map',()=>{
  const reduced=streets.filter(e=>e!==street(0,1));
  assert.equal(canClose(street(4,0),reduced),false);
  assert.equal(canClose(edge,reduced),true);
  assert.ok(streets.every(e=>canClose(e)));
});
