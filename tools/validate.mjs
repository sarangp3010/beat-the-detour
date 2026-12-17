import {boards} from '../src/solo.ts';
import {validate} from './solver.mjs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

assert.ok(boards.length>=100);
validate(boards);
for(const {id,revision,shortest,examples,...board} of boards){
 const actual=createHash('sha256').update(JSON.stringify(board)).digest('hex').slice(0,16);
 assert.equal(revision,actual,id+' has stale save metadata');
}
console.log('Validated',boards.length,'levels and',boards.reduce((sum,m)=>sum+m.examples.length,0),'shortest routes.');
import './validate-daily.mjs';
