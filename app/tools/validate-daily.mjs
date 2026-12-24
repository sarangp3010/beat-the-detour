import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {boards,score} from '../src/solo.ts';
import {rotation,catalog,rematch,choose,bundledCalendar,validateCalendar,boardOn} from '../src/daily.ts';
import {canonical,examples,solve,validate} from './solver.mjs';
import {withClosure} from '../src/closure.ts';

assert.equal(rotation.length,14);
assert.equal(catalog.length,64);
assert.equal(validateCalendar(bundledCalendar),bundledCalendar);
assert.equal(bundledCalendar.assignments.length,61);
assert.equal(bundledCalendar.assignments[0].date,'2026-12-13');
assert.equal(bundledCalendar.assignments[11].date,'2026-12-24');
assert.equal(bundledCalendar.assignments.at(-1).date,'2027-02-11');
assert.equal(new Set(bundledCalendar.assignments.slice(11).map(entry=>entry.boardId)).size,50);
const layouts=new Set(boards.map(canonical));
let count=0,invalid=0;
for(const [index,map] of catalog.entries()){
 assert.equal(map.id,'daily-'+String(index+1).padStart(2,'0'));
 if(index>=14){
  const {id,revision,shortest,examples,options,...shape}=map;
  assert.equal(revision,createHash('sha256').update(JSON.stringify(shape)).digest('hex').slice(0,16));
 }
 assert(!layouts.has(canonical(map)),map.id+' duplicates a campaign or daily map');
 layouts.add(canonical(map));
 // Apply all of the campaign's placement, network and optimality checks.
 validate([{...map,id:'solo-001'}]);
 const possible=[];
 for(const edge of map.streets){
  if(map.closed.includes(edge))continue;
  const paths=examples(withClosure(map,edge));
  if(!paths.length){invalid++;continue}
  possible.push(edge);
  const round=rematch(map,edge);
  assert.deepEqual(round.examples,paths);
  assert.equal(round.shortest,paths[0].length-1);
  for(const path of round.examples)assert.equal(score(round,path),round.shortest);
  count++;
 }
 assert.deepEqual(Object.keys(map.options).sort(),possible.sort());
 for(const path of map.examples){
  const edge=choose(map,path);
  assert(edge&&possible.includes(edge),map.id+' cannot detour its shortest route');
  assert.equal(score(rematch(map,edge),rematch(map,edge).examples[0]),rematch(map,edge).shortest);
 }
 // A route that never traverses a safe closure would be a solution with
 // every safe edge removed. Prove no such route exists, even with repeats.
 assert.equal(solve({...map,closed:[...map.closed,...possible]}),null,map.id+' has a stranded route');
}
for(const entry of bundledCalendar.assignments){
 const board=boardOn(entry.date);
 assert.equal(board.id,entry.boardId);
 assert.equal(board.revision,entry.revision);
}
console.log('Validated',catalog.length,'daily boards,',count,'solvable detours,',invalid,'rejected closures and',bundledCalendar.assignments.length,'calendar dates.');
