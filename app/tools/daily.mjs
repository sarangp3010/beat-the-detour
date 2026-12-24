import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {grid} from '../src/game.ts';
import {examples,canonical,solve} from './solver.mjs';
import {withClosure} from '../src/closure.ts';
import campaign from '../src/levels.json' with {type:'json'};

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
// A fixed seed and fixed acceptance rules make this a reproducible authoring
// step. The first 14 records above are never regenerated with new IDs/revisions.
let seed=0x5eed2026;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function pick(list){return list[Math.floor(random()*list.length)]}
function sample(list,count){const copy=[...list],result=[];while(result.length<count&&copy.length){result.push(copy.splice(Math.floor(random()*copy.length),1)[0])}return result}
const seen=new Set([...campaign,...daily].map(canonical));
const themes=[
 {n:4,h:3,c:1}, {n:4,h:4,c:2}, {n:5,h:3,c:2},
 {n:5,h:4,c:2,oneWay:true}, {n:4,h:3,c:1,parcel:true},
 {n:5,h:4,c:2,bridge:true}, {n:5,h:4,c:3,parcel:true,oneWay:true},
 {n:4,h:4,c:2,bridge:true}, {n:5,h:5,c:3,oneWay:true},
 {n:5,h:4,c:2,parcel:true,bridge:true},
];
for(let i=0;i<50;i++){
 const theme=themes[i%themes.length];
 let accepted=false;
 const reasons={duplicate:0,first:0,direction:0,parcel:0,bridge:0,options:0,allClosed:0};
 for(let attempt=0;attempt<3000&&!accepted;attempt++){
  const n=theme.n,streets=grid(n,n),nodes=Array.from({length:n*n},(_,j)=>j);
  const depot=pick([0,n-1,n*(n-1),n*n-1]);
  const houses=sample(nodes.filter(j=>j!==depot),theme.h).sort((a,b)=>a-b);
  const closed=sample(streets,theme.c).sort();
  const open=streets.filter(edge=>!closed.includes(edge));
  const directed=theme.oneWay?pick(open):undefined;
  const [from,to]=directed?.split('-').map(Number)??[];
  const oneWay=directed?(random()<.5?[from,to]:[to,from]):undefined;
  const bridge=theme.bridge?pick(open.filter(edge=>edge!==directed)):undefined;
  const pickup=theme.parcel?pick(nodes.filter(j=>j!==depot&&!houses.includes(j))):undefined;
  const parcels=pickup===undefined?undefined:[[pickup,pick(houses)]];
  const id='daily-'+String(i+15).padStart(2,'0');
  const shape={rows:n,columns:n,depot,streets,houses,closed,...(oneWay?{oneWay:[oneWay]}:{}),...(bridge?{bridges:[bridge]}:{}),...(parcels?{parcels}:{})};
  const key=canonical(shape);
  if(seen.has(key)){reasons.duplicate++;continue}
  const first=solutions(shape);
  if(!first||first.shortest<8||first.shortest>25){reasons.first++;continue}
  if(theme.oneWay&&!first.examples.some(path=>path.some((node,j)=>j>0&&node===oneWay[1]&&path[j-1]===oneWay[0]))){reasons.direction++;continue}
  if(theme.parcel&&solve({...shape,parcels:[]})?.length===first.shortest+1){reasons.parcel++;continue}
  if(theme.bridge&&!first.examples.some(path=>path.some((node,j)=>j>0&&bridge===`${Math.min(node,path[j-1])}-${Math.max(node,path[j-1])}`))){reasons.bridge++;continue}
  const options={};
  for(const edge of open){const result=solutions(withClosure(shape,edge));if(result)options[edge]=result}
  if(!Object.keys(options).length||first.examples.some(path=>!path.some((node,j)=>j>0&&options[`${Math.min(node,path[j-1])}-${Math.max(node,path[j-1])}`]))){reasons.options++;continue}
  if(solve({...shape,closed:[...closed,...Object.keys(options)]})){reasons.allClosed++;continue}
  const revision=createHash('sha256').update(JSON.stringify(shape)).digest('hex').slice(0,16);
  daily.push({id,revision,...shape,...first,options});
  seen.add(key);
  accepted=true;
 }
 if(!accepted)throw Error('Could not generate '+(i+15)+' '+JSON.stringify(reasons));
}
writeFileSync(new URL('../src/daily.json',import.meta.url),'[\n'+daily.map(m=>JSON.stringify(m)).join(',\n')+'\n]\n');
