import './style.css';
import {boards,score,type MapData} from '../../app/src/solo.ts';
import {rotation,boardOn,localDate} from '../../app/src/daily.ts';
import {street,endpoints,grid,type Street,type Route} from '../../app/src/game.ts';
import {inspect} from '../../app/src/rules.ts';
import {shortestPaths} from '../../app/src/solver.ts';
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const select=(id:string)=>$<HTMLSelectElement>(id), button=(id:string)=>$<HTMLButtonElement>(id);
const sources=[boards,rotation] as const;
let selected:MapData=boards[0],draft:MapData|null=null,examples:readonly Route[]=selected.examples,example=0,step=0,valid=false;
const parseNums=(v:string)=>v.trim()?v.split(',').map(x=>Number(x.trim())):[];
const parseEdges=(v:string)=>v.trim()?v.split(',').map(x=>x.trim() as Street):[];
const entries=[['depot','Depot','number'],['houses','Houses','nums'],['closed','Closures','edges'],['oneWay','One way (from>to)','directions'],['parcels','Pickups (parcel>house)','pairs'],['bridges','Bridges','edges']] as const;
function current(){return draft??selected}
function draw(){
 const m=current(),route=examples[example]??[m.depot],p=route.slice(0,step+1),s=inspect(m,p),size=500,pad=35,unit=430/(Math.max(m.rows,m.columns)-1);
 const xy=(i:number)=>[pad+(i%m.columns)*unit,pad+Math.floor(i/m.columns)*unit];
 const line=(a:number,b:number,color:string,width:number)=>{const [x,y]=xy(a),[u,v]=xy(b);return `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`};
 let svg=`<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${m.rows} by ${m.columns} board, ${m.houses.length} houses"><rect width="500" height="500" fill="#dfe8d7"/>`;
 for(const e of m.streets){let [a,b]=endpoints(e);svg+=line(a,b,'#fffdf4',12)}
 for(let i=1;i<p.length;i++)svg+=line(p[i-1],p[i],'#13786d',9);
 for(const e of m.closed){let [a,b]=endpoints(e),[x,y]=xy(a),[u,v]=xy(b);svg+=`<text x="${(x+u)/2}" y="${(y+v)/2+8}" text-anchor="middle" font-size="28" fill="#ad3c16">⛔</text>`}
 for(const [a,b] of m.oneWay??[]){let [x,y]=xy(a),[u,v]=xy(b);svg+=`<text x="${(x+u)/2}" y="${(y+v)/2-5}" text-anchor="middle" font-size="22">${x===u?(a<b?'↓':'↑'):(a<b?'→':'←')}</text>`}
 for(const e of m.bridges??[]){let [a,b]=endpoints(e),[x,y]=xy(a),[u,v]=xy(b);svg+=`<text x="${(x+u)/2}" y="${(y+v)/2+7}" font-size="20" fill="#2457a2">1</text>`}
 for(let i=0;i<m.rows*m.columns;i++){let [x,y]=xy(i),house=m.houses.includes(i),depot=m.depot===i,pick=m.parcels?.some(([a])=>a===i);svg+=`<circle cx="${x}" cy="${y}" r="${house||depot||pick?19:10}" fill="${depot?'#203e38':pick?'#7444a0':house?'#b65018':'white'}" stroke="#13786d" stroke-width="2"/><text x="${x}" y="${y+6}" text-anchor="middle" fill="${house||depot||pick?'white':'#203e38'}" font-size="19">${depot?'◆':pick?'A':house?'⌂':''}</text>${s?.delivered.includes(i)?`<text x="${x+12}" y="${y-12}" fill="#13786d" font-size="20">✓</text>`:''}`}
 $('board').innerHTML=svg+'</svg>';
 $('step').textContent=examples.length?`Step ${step} / ${route.length-1} · ${s?.delivered.length??0}/${m.houses.length} delivered`:'No verified route';
 button('prev').disabled=step===0;button('next').disabled=step>=route.length-1;button('restart').disabled=step===0;
}
function render(){
 const m=current();$('title').textContent=(draft?'Draft of ':'')+m.id;
 $('summary').textContent=`${m.rows}×${m.columns} · ${m.houses.length} houses · ${m.streets.length} streets · ${m.closed.length} closures${draft?' · Unsaved draft':''}`;
 const ex=select('example');ex.replaceChildren(...examples.map((_,i)=>new Option(`Shortest route ${i+1}`,String(i))));ex.value=String(example);draw();
}
function list(){
 const listElement=$('list');listElement.replaceChildren();const items=sources[select('collection').value==='daily'?1:0];let count=0;
 for(const board of items){if(select('grid').value!=='all'&&select('grid').value!==`${board.rows}×${board.columns}`)continue;
 const rule=select('rule').value;if(rule!=='all'&&!(rule==='closed'?board.closed.length:rule==='singleUse'?board.singleUse:board[rule as 'oneWay'|'parcels'|'bridges']?.length))continue;
 const b=document.createElement('button');b.textContent=`${board.id} · ${board.rows}×${board.columns} · best ${board.shortest}`;b.dataset.id=board.id;b.setAttribute('aria-current',String(!draft&&selected.id===board.id));b.onclick=()=>{selected=board;draft=null;valid=false;examples=board.examples;step=example=0;$('editor').hidden=true;list();render()};listElement.append(b);count++}
 $('count').textContent=`${count} boards shown`;
}
function date(){const date=select('date').value;const m=boardOn(date);$('dateResult').textContent=`${date} plays ${m.id} · ${m.rows}×${m.columns}`}
for(const id of ['collection','grid','rule'])select(id).onchange=list;select('date').value=localDate();select('date').onchange=date;
button('prev').onclick=()=>{step--;draw()};button('next').onclick=()=>{step++;draw()};button('restart').onclick=()=>{step=0;draw()};select('example').onchange=()=>{example=Number(select('example').value);step=0;draw()};
function fieldValue(m:MapData,key:string){const value=(m as unknown as Record<string,unknown>)[key];return key==='oneWay'||key==='parcels'?(value as number[][]|undefined)?.map(pair=>pair.join('>')).join(',')??'':Array.isArray(value)?value.join(','):String(value??'')}
function fields(){const container=$('fields');container.replaceChildren();for(const [key,label] of entries){const wrap=document.createElement('label');wrap.textContent=label;const input=document.createElement('input');input.id='f-'+key;input.value=fieldValue(current(),key);input.oninput=()=>{valid=false;button('export').disabled=true;$('validation').textContent='Changes pending validation.'};wrap.append(input);container.append(wrap)}}
button('duplicate').onclick=()=>{draft=structuredClone(selected);draft.id='draft-'+selected.id;examples=selected.examples;step=example=0;valid=false;button('export').disabled=true;$('editor').hidden=false;fields();render();$('validation').textContent='Edit the fields, then validate.'};
function parsePairs(text:string){return text.trim()?text.split(',').map(part=>part.trim().split('>').map(Number)):[]}
function readForm(){if(!draft)throw Error('Duplicate a board first');const m:MapData={...draft,depot:Number($<HTMLInputElement>('f-depot').value),houses:parseNums($<HTMLInputElement>('f-houses').value),closed:parseEdges($<HTMLInputElement>('f-closed').value),oneWay:parsePairs($<HTMLInputElement>('f-oneWay').value),parcels:parsePairs($<HTMLInputElement>('f-parcels').value),bridges:parseEdges($<HTMLInputElement>('f-bridges').value)};return m}
function structure(m:MapData){const n=m.rows*m.columns,legal=new Set(grid(m.rows,m.columns)),roads=new Set(m.streets),integer=(x:number)=>Number.isInteger(x)&&x>=0&&x<n;
 if(!Number.isInteger(m.rows)||!Number.isInteger(m.columns)||m.rows<2||m.columns<2||m.rows>8||m.columns>8)throw Error('Grid dimensions must be 2–8.');
 if(!integer(m.depot)||!m.houses.length||m.houses.some(x=>!integer(x)||x===m.depot)||new Set(m.houses).size!==m.houses.length)throw Error('Invalid depot or house placement.');
 if(m.streets.some(e=>!legal.has(e))||new Set(m.streets).size!==m.streets.length)throw Error('Invalid streets.');
 if(m.closed.some(e=>!roads.has(e))||new Set(m.closed).size!==m.closed.length)throw Error('Closures must use distinct existing streets.');
 for(const [a,b] of m.oneWay??[])if(!integer(a)||!integer(b)||!roads.has(street(a,b))||m.closed.includes(street(a,b)))throw Error('One-way directions must follow open streets.');
 for(const e of m.bridges??[])if(!roads.has(e)||m.closed.includes(e))throw Error('Bridges must use open streets.');
 for(const [p,h] of m.parcels??[])if(!integer(p)||!m.houses.includes(h)||p===h)throw Error('Each pickup must be on the map and match a house.');
 if((m.houses.length+(m.parcels?.length??0)+(m.bridges?.length??0))>25)throw Error('Too many state markers for the solver.');
}
async function validate(){valid=false;button('export').disabled=true;let m:MapData;try{m=readForm();structure(m)}catch(e){$('validation').textContent=(e as Error).message;return}
 draft=m;$('validation').textContent='Searching for an exact shortest route…';await new Promise(r=>setTimeout(r,0));
 try{const solver=shortestPaths(m,m.depot,0,{limit:3}),start=performance.now();let result:IteratorResult<void,number[][]>;do{result=solver.next();if(performance.now()-start>3000){$('validation').textContent='Solver timeout. This board has not been proven solvable or unsolvable.';render();return}if(!result.done)await new Promise(r=>setTimeout(r,0))}while(!result.done);
 if(!result.value.length){examples=[];$('validation').textContent='Unsolvable board. No route serves every house and returns to the depot.';render();return}
 if(result.value.some(route=>score(m,route)!==result.value[0].length-1))throw Error('Solver returned an invalid route.');
 examples=result.value;example=step=0;m.shortest=examples[0].length-1;m.examples=examples;valid=true;button('export').disabled=false;$('validation').textContent=`Validated. Exact shortest route: ${m.shortest} streets.`;render()
 }catch(e){$('validation').textContent='Validation error: '+(e as Error).message}}
button('validate').onclick=validate;
button('export').onclick=()=>{if(!valid||!draft)return;const data={format:'BTD-draft-v1',board:draft};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=draft.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$<HTMLInputElement>('import').onchange=async e=>{const f=(e.target as HTMLInputElement).files?.[0];if(!f)return;try{const data=JSON.parse(await f.text());if(data.format!=='BTD-draft-v1'||!data.board||typeof data.board.id!=='string'||!data.board.id.startsWith('draft-'))throw Error('Import a Beat the Detour draft JSON.');structure(data.board as MapData);draft=data.board as MapData;valid=false;button('export').disabled=true;examples=[];step=example=0;$('editor').hidden=false;fields();render();$('validation').textContent='Draft imported. Validate before export.'}catch(e){$('validation').textContent='Import failed: '+(e as Error).message}};
date();list();render();
