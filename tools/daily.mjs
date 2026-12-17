import {writeFileSync} from 'node:fs';
import {grid} from '../src/game.ts';
import {examples} from './solver.mjs';
import {withClosure} from '../src/closure.ts';

const designs=[
 [4,[0,1,3,12]],
 [5,[1,8,15,21],{closed:['6-7','11-16']}],
 [4,[0,2,4,7,13],{oneWay:[[0,1],[14,13],[7,11]]}],
 [5,[0,4,16,22],{parcels:[[6,4]]}],
 [5,[2,8,10,19,21],{bridges:['12-13'],closed:['6-11']}],
 [4,[1,3,8,14],{oneWay:[[6,10]],parcels:[[12,1]]}],
 [5,[0,3,9,17,20],{oneWay:[[14,9]],closed:['1-6','12-17'],bridges:['10-11']}],
 [4,[0,6,11,12],{closed:['8-9','9-13']}],
 [5,[1,5,13,19,22],{oneWay:[[6,7],[11,10]],closed:['8-13']}],
 [4,[0,3,9,13],{parcels:[[14,0]],bridges:['9-10']}],
 [5,[2,4,10,16,23],{parcels:[[20,16]],closed:['7-12','11-12']}],
 [5,[0,8,14,15,22],{bridges:['6-11'],oneWay:[[12,13],[2,1]]}],
 [4,[1,4,7,12],{oneWay:[[2,6]],closed:['9-10'],parcels:[[13,7]]}],
 [5,[1,4,11,17,20],{oneWay:[[3,8]],bridges:['10-15'],parcels:[[21,1]],closed:['6-7','13-18']}],
];
function solutions(map){
 const paths=examples(map);
 return paths.length?{shortest:paths[0].length-1,examples:paths}:null;
}
const daily=designs.map(([n,houses,extra],i)=>{
 const board={id:'daily-'+String(i+1).padStart(2,'0'),revision:'1',rows:n,columns:n,depot:n*n-1,streets:grid(n,n),houses,closed:[],...extra};
 const options={};
 for(const edge of board.streets){
 if(board.closed.includes(edge))continue;
 const result=solutions(withClosure(board,edge));
 if(result)options[edge]=result;
 }
 return {...board,...solutions(board),options};
});
writeFileSync(new URL('../src/daily.json',import.meta.url),'[\n'+daily.map(m=>JSON.stringify(m)).join(',\n')+'\n]\n');
