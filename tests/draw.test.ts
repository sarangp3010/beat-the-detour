import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { startStroke } from '../src/draw.ts';
import { boards, play, resume, encode, decode, score } from '../src/solo.ts';
import { begin, advanceDaily, roundMap, readDaily } from '../src/daily.ts';
import { street, type Route } from '../src/game.ts';
import { type Roads } from '../src/rules.ts';

const map = boards[0];
test('fast straight swipe, one-step Undo and sharp corners match taps and never auto-submit',()=>{
  const stroke=startStroke(map,[15]);
  const first=stroke.trace(-3,0.12).moves;
  assert.deepEqual(first,[14,13,12]);
  let session=resume();
  for(const move of first) session=play(session,{move});
  assert.deepEqual(play(decode(encode(session)),'undo').route,[15,14,13]);
  for(const [x,y] of [[-3,-3],[0,-3],[0,0]]) {
    for(const move of stroke.trace(x,y).moves) session=play(session,{move});
  }
  let taps=resume();
  for(const move of [14,13,12,8,4,0,1,2,3,7,11,15]) taps=play(taps,{move});
  assert.equal(encode(session),encode(taps));
  assert.equal(session.screen,'map');
  assert.equal(session.best.length,0);
  assert.equal(play(session,'submit').best[0],12);
});

test('diagonal and multi-touch stop at the last accepted dot until lift',()=>{
  for (const [x,y,n] of [[-2,-1,1],[-3,0,2]]) {
    const s=startStroke(map,[15]);
    assert.deepEqual(s.trace(-1,0).moves,[14]);
    const result=s.trace(x,y,n);
    assert.deepEqual(result.moves,[]);
    if(n===1) assert.match(result.feedback,/straight/);
    assert.deepEqual(s.trace(-3,0).moves,[]);
  }
});

test('a swipe cannot skip closures or reverse arrows, bridges or spent streets',()=>{
 const edge=street(14,13);
 for(const [rules,reason] of [
   [{closed:[edge]},/closed/],
   [{oneWay:[[13,14]]},/One way/],
 ] as const){
   const s=startStroke({...map,...rules},[15]);
   const result=s.trace(-3,0);
   assert.deepEqual(result.moves,[14]);
   assert.match(result.feedback,reason);
   assert.deepEqual(s.trace(-1,-1).moves,[]);
 }
 for(const [rules,reason] of [[{singleUse:true},/already used/],[{bridges:[edge]},/spent/]] as const){
   const s=startStroke({...map,...rules},[15]);
   assert.deepEqual(s.trace(-2,0).moves,[14,13]);
   assert.match(s.trace(0,0).feedback,reason);
 }
});

function drawExample(board:Roads,route:Route){
 const start=board.depot, s=startStroke(board,[start]);
 return route.slice(1).flatMap(i=>{
   const result=s.trace(i%board.columns-start%board.columns,Math.floor(i/board.columns)-Math.floor(start/board.columns));
   assert.equal(result.feedback,'');
   return result.moves;
 });
}
test('all campaign examples draw with matching pickup, bridge and no-repeat scores',()=>{
 for(const board of boards) for(const route of board.examples){
   const drawn=[board.depot,...drawExample(board,route)];
   assert.deepEqual(drawn,route);
   assert.equal(score(board,drawn),board.shortest);
 }
});
test('both daily rounds save the drawn route and require explicit submission',()=>{
 let s=begin('2026-12-13');
 for(const round of [1,2] as const){
   const board=roundMap(s,round);
   const route=board.examples[0];
   for(const move of drawExample(board,route))s=advanceDaily(s,{move});
   assert.deepEqual(s.route,route);
   assert.equal(s.scores.length,round-1);
   assert.deepEqual(readDaily(JSON.stringify({[s.date]:s}))[s.date].route,route);
   s=advanceDaily(s,'submit');
   assert.equal(s.scores[round-1],board.shortest);
   if(round===1)s=advanceDaily(s,'detour');
 }
 assert.equal(s.phase,'done');
});
