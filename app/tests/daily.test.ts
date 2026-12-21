import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {advanceDaily,begin,boardOn,choose,dailyKey,localDate,readDaily,rotation,roundMap,unfinished,updateArchive,type DailySession} from '../src/daily.ts';
import {campaignKey,decode,encode,play,resume,score} from '../src/solo.ts';
import {traveled} from '../src/game.ts';
import {examples,solve} from '../tools/solver.mjs';
import {withClosure} from '../src/closure.ts';

const day='2026-12-13';
const perimeter=[14,13,12,8,4,0,1,2,3,7,11,15];
const around=[14,13,12,8,4,0,4,5,1,2,3,7,11,15];
function walk(s:DailySession,moves:readonly number[]){
 for(const move of moves)s=advanceDaily(s,{move});
 return s;
}
function restart(s:DailySession){
 return readDaily(JSON.stringify(updateArchive({},s)))[s.date];
}
test('local calendar days rotate offline every 14 days, including across DST and years',()=>{
 assert.equal(localDate(new Date(2026,11,13,23,59)),day);
 assert.equal(localDate(new Date(2026,11,14,0,0)),'2026-12-14');
 assert.equal(boardOn(day),rotation[0]);
 assert.equal(boardOn(day),boardOn('2026-12-27'));
 assert.equal(boardOn(day),boardOn('2026-11-29'));
 assert.equal(boardOn('2027-03-08'),boardOn('2027-03-22'));
 assert.equal(boardOn('2026-12-29'),boardOn('2027-01-12'));
 assert.equal(new Set(Array.from({length:14},(_,i)=>boardOn(localDate(new Date(2026,11,13+i))).id)).size,14);
});
test('both rounds survive restart, reset keeps the barricade and neither direction is allowed',()=>{
 const partial=walk(begin(day),[14,13]);
 assert.deepEqual(restart(partial),partial);
 assert.equal(advanceDaily(partial,'submit'),partial);
 const submitted=advanceDaily(walk(restart(partial),perimeter.slice(2)),'submit');
 assert.deepEqual(submitted.scores,[12]);
 const second=advanceDaily(restart(submitted),'detour');
 assert.equal(second.closure,'0-1');
 assert.ok(traveled(submitted.route).includes(second.closure!));
 const left=walk(second,around.slice(0,6));
 assert.deepEqual(restart(left),left);
 assert.equal(walk(left,[1]),left);
 const reset=advanceDaily(restart(left),'reset');
 assert.deepEqual(reset,second);
 const right=walk(reset,[11,7,3,2,1]);
 assert.equal(walk(right,[0]),right);
 const done=advanceDaily(walk(reset,around),'submit');
 assert.deepEqual(done.scores,[12,14]);
 assert.deepEqual(restart(done),done);
 assert.equal(unfinished(done),false);
 for(const round of [1,2] as const){
  const board=roundMap(done,round);
  assert.equal(board.shortest,done.scores[round-1]);
  assert.deepEqual(board.examples,examples(board));
  for(const route of board.examples)assert.equal(score(board,route),board.shortest);
 }
 assert.equal(score(roundMap(done,2),submitted.route),null);
});
test('detours are order-independent, maximize the minimum, and exclude direction traps',()=>{
 const m=rotation[2];
 const trap=withClosure(m,'0-4');
 assert.equal(solve(trap),null);
 assert.ok(solve({...trap,oneWay:[]}));
 assert.equal(m.options['0-4'],undefined);
 assert.equal(choose(m,[0,4]),undefined);
 for(const map of rotation)for(const path of map.examples){
  const edge=choose(map,path)!;
  assert.ok(traveled(path).includes(edge));
  assert.equal(edge,choose(map,[...path].reverse()));
  const costs=traveled(path).map(e=>map.options[e]?.shortest??0);
  assert.equal(map.options[edge]!.shortest,Math.max(...costs));
 }
});
test('all 14 days play end-to-end and reopen with the correct two solutions',()=>{
 for(let i=0;i<14;i++){
  const start=begin(localDate(new Date(2026,11,13+i)));
  const m=roundMap(start,1);
  const first=advanceDaily(walk(start,m.examples[0].slice(1)),'submit');
  const second=advanceDaily(first,'detour');
  const r=roundMap(second,2);
  const done=advanceDaily(walk(second,r.examples[0].slice(1)),'submit');
  assert.equal(done.phase,'done');
  assert.deepEqual(restart(done).scores,[m.shortest,r.shortest]);
 }
});
test('after midnight an old round and today can progress independently without touching campaign',()=>{
 const campaign=play(resume(),{move:14});
 const store=new Map([[campaignKey,encode(campaign)]]);
 const previous=walk(begin(day),perimeter.slice(0,2));
 const today=walk(begin('2026-12-14'),[23]);
 store.set(dailyKey,JSON.stringify(updateArchive(updateArchive({},previous),today)));
 const saved=readDaily(store.get(dailyKey)!);
 assert.equal(unfinished(saved[day]),true);
 const submitted=advanceDaily(walk(saved[day],perimeter.slice(2)),'submit');
 const second=advanceDaily(submitted,'detour');
 const done=advanceDaily(walk(second,around),'submit');
 const updated=updateArchive(saved,done);
 assert.deepEqual(updated[today.date],today);
 assert.equal(updated[day].phase,'done');
 assert.deepEqual(decode(store.get(campaignKey)!),campaign);
});
