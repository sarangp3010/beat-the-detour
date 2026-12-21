import assert from 'node:assert/strict';
import {boards,score} from '../src/solo.ts';
import {rotation,rematch} from '../src/daily.ts';
import {canonical,examples,solve,validate} from './solver.mjs';
import {withClosure} from '../src/closure.ts';

assert.equal(rotation.length,14);
const layouts=new Set(boards.map(canonical));
let count=0,invalid=0;
for(const [index,map] of rotation.entries()){
 assert.equal(map.id,'daily-'+String(index+1).padStart(2,'0'));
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
 // A route that never traverses a safe closure would be a solution with
 // every safe edge removed. Prove no such route exists, even with repeats.
 assert.equal(solve({...map,closed:[...map.closed,...possible]}),null,map.id+' has a stranded route');
}
console.log('Validated 14 daily boards,',count,'solvable detours and',invalid,'rejected closures.');
