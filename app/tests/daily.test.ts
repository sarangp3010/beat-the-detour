import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {spawnSync} from 'node:child_process';
import {advanceDaily,begin,boardOn,choose,dailyKey,localDate,readDaily,rotation,catalog,bundledCalendar,validateCalendar,activeCalendar,activateCalendar,canOpenDailyDate,monthDates,shiftMonth,roundMap,unfinished,updateArchive,type DailySession} from '../src/daily.ts';
import {campaignKey,decode,encode,play,resume,score} from '../src/solo.ts';
import {traveled} from '../src/game.ts';
import {examples,solve} from '../tools/solver.mjs';
import {withClosure} from '../src/closure.ts';
import {generateChallengeCode,validateChallengeCode} from '../src/challenge.ts';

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
test('UTC calendar keeps published boards and locks future dates until midnight',()=>{
 assert.equal(localDate(new Date('2026-12-23T23:59:59Z')),'2026-12-23');
 assert.equal(localDate(new Date('2026-12-24T00:00:00Z')),'2026-12-24');
 assert.equal(canOpenDailyDate('2026-12-24',new Date('2026-12-23T23:59:59Z')),false);
 assert.equal(canOpenDailyDate('2026-12-24',new Date('2026-12-24T00:00:00Z')),true);
 assert.throws(()=>begin('2026-12-24',new Date('2026-12-23T23:59:59Z')));
 assert.equal(boardOn(day),rotation[0]);
 assert.equal(boardOn('2026-12-23'),rotation[10]);
 assert.equal(boardOn('2026-12-24'),catalog[14]);
 assert.equal(boardOn('2027-02-12'),rotation[5]);
 assert.equal(new Set(bundledCalendar.assignments.slice(11).map(entry=>entry.boardId)).size,50);
 assert.equal(monthDates('2027-01').filter(Boolean).length,31);
 assert.equal(shiftMonth('2026-12',1),'2027-01');
 assert.equal(shiftMonth('2027-01',-1),'2026-12');
});
test('Honolulu and Tokyo select the same board on both sides of UTC midnight',()=>{
 const script=`import {utcDate,boardOn,canOpenDailyDate} from './src/daily.ts';
 const before=new Date('2026-12-23T23:59:59Z'),after=new Date('2026-12-24T00:00:00Z');
 console.log(JSON.stringify([utcDate(before),boardOn(utcDate(before)).id,canOpenDailyDate('2026-12-24',before),utcDate(after),boardOn(utcDate(after)).id,canOpenDailyDate('2026-12-24',after)]));`;
 for(const zone of ['Pacific/Honolulu','Asia/Tokyo']){
  const run=spawnSync(process.execPath,['--experimental-strip-types','--input-type=module','-e',script],{cwd:process.cwd(),env:{...process.env,TZ:zone},encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);
  assert.deepEqual(JSON.parse(run.stdout),['2026-12-23','daily-11',false,'2026-12-24','daily-15',true]);
 }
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
  const start=begin(localDate(new Date(Date.UTC(2026,11,13+i))),new Date('2027-03-01T00:00:00Z'));
  const m=roundMap(start,1);
  const first=advanceDaily(walk(start,m.examples[0].slice(1)),'submit');
  const second=advanceDaily(first,'detour');
  const r=roundMap(second,2);
  const done=advanceDaily(walk(second,r.examples[0].slice(1)),'submit');
  assert.equal(done.phase,'done');
  assert.deepEqual(restart(done).scores,[m.shortest,r.shortest]);
 }
});
test('all 50 scheduled additions play both rounds and retain their pinned board revision',()=>{
 const entries=bundledCalendar.assignments.slice(11);
 assert.equal(entries.length,50);
 for(const entry of entries){
  const first=begin(entry.date,new Date('2027-03-01T00:00:00Z'));
  assert.equal(first.id,entry.boardId);
  assert.equal(first.revision,entry.revision);
  const base=roundMap(first,1);
  const submitted=advanceDaily(walk(first,base.examples[0].slice(1)),'submit');
  const rematch=advanceDaily(submitted,'detour');
  assert.equal(rematch.phase,'second');
  const next=roundMap(rematch,2);
  const completed=advanceDaily(walk(rematch,next.examples[0].slice(1)),'submit');
  assert.deepEqual(restart(completed).scores,[base.shortest,next.shortest]);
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
test('cached or downloaded calendars cannot change a published date or name an unknown revision',()=>{
 const base=structuredClone(bundledCalendar);
 assert.equal(validateCalendar(JSON.stringify(base)).assignments.length,61);
 assert.deepEqual(activateCalendar(JSON.stringify(base)),base);
 const changed=structuredClone(base);changed.assignments[0].boardId='daily-02';
 assert.throws(()=>activateCalendar(changed),/changed/);
 const duplicate=structuredClone(base);duplicate.assignments[1].date=duplicate.assignments[0].date;
 assert.throws(()=>validateCalendar(duplicate));
 const unknown=structuredClone(base);unknown.assignments[60].revision='missing';
 assert.throws(()=>validateCalendar(unknown));
 assert.throws(()=>validateCalendar({...base,assignments:[...base.assignments,{date:'2027-02-30',boardId:'daily-01',revision:'1'}]}));
 assert.deepEqual(activeCalendar(),base);
});
test('old saved Daily sessions gain a revision and keep their original board after the calendar changes',()=>{
 const first=advanceDaily(walk(begin(day),perimeter),'submit');
 const second=advanceDaily(first,'detour');
 const legacy={...second} as DailySession & {revision?:string};
 delete legacy.revision;
 const restored=readDaily(JSON.stringify({[day]:legacy}))[day];
 assert.equal(restored.revision,rotation[0].revision);
 assert.equal(roundMap(restored,2).shortest,14);
 assert.equal(restored.closure,second.closure);
 const reassigned='2026-12-24';
 const oldBoard=rotation[11];
 const oldDraft={date:reassigned,id:oldBoard.id,phase:'first',route:[oldBoard.depot],scores:[]};
 const pinned=readDaily(JSON.stringify({[reassigned]:oldDraft}))[reassigned];
 assert.equal(roundMap(pinned,1).id,oldBoard.id);
 assert.notEqual(boardOn(reassigned).id,oldBoard.id);
});
test('a Daily challenge code stays tied to its original board revision and barricade',()=>{
 const base=catalog[63],edge=choose(base,base.examples[0])!;
 const map=roundMap({...begin('2027-02-11',new Date('2027-03-01T00:00:00Z')),closure:edge,phase:'second'},2);
 const code=generateChallengeCode(map,edge,map.shortest,map.examples[0]);
 assert.equal(validateChallengeCode(code).valid,true);
 assert.equal(validateChallengeCode(code.replace(':'+base.revision+':',':old:')).valid,false);
 assert.equal(validateChallengeCode(code.replace(edge,'99-100')).valid,false);
});
