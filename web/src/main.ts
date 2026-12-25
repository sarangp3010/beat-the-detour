import './style.css';
import {boards,score,play,decode,encode,type Session,type Action,type MapData} from '../../app/src/solo.ts';
import {chapterProgress} from '../../app/src/chapters.ts';
import {begin,advanceDaily,roundMap,boardOn,choose,localDate,readDaily,unfinished,calendarKey,activateCalendar,activeCalendar,dailySource,monthDates,shiftMonth,canOpenDailyDate,firstDailyDate,type DailySession,type Archive,type DailyMap} from '../../app/src/daily.ts';
import {findHint} from '../../app/src/hint.ts';
import {branch,practiceMove,type Practice} from '../../app/src/practice.ts';
import {
  newRoute,
  undoRoute,
  currentIntersection,
  streetCount,
  street,
  traveled,
  endpoints,
  type Route,
} from '../../app/src/game.ts';
import { inspect, rejection } from '../../app/src/rules.ts';
import { startStroke } from '../../app/src/draw.ts';
import { openChallenge } from './challenge.ts';
import { generateChallengeCode } from '../../app/src/challenge.ts';
import { advanceRush, createRush, readRushBests, reconcileRush, rushBestKey, rushBoard, rushKey, rushRemaining, saveRushBest, type RushState, type RushSettings, type RushAction } from '../../app/src/rush.ts';
import { neighborhood } from './art.ts';

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const button = (id: string) => el<HTMLButtonElement>(id);
const dialog = (id: string) => el<HTMLDialogElement>(id);
const basePath=import.meta.env.BASE_URL;
const levelsPath=basePath+'levels/';
el<HTMLAnchorElement>('levelsOpen').href=levelsPath;
document.querySelector<HTMLAnchorElement>('a.brand')!.href=basePath;
document.querySelector<HTMLAnchorElement>('#result a')!.href=basePath;
const board = el('board');
el('art').innerHTML = neighborhood();
document
  .querySelectorAll('dialog .close')
  .forEach((close) => close.addEventListener('click', () => close.closest('dialog')!.close()));
button('help').onclick = () => dialog('guide').showModal();
button('gotit').onclick = () => dialog('guide').close();
button('challenge').onclick = () => {
  el('error').textContent = '';
  dialog('entry').showModal();
  el('code').focus();
};
let campaign:Session;try{campaign=decode(localStorage.getItem('btd.web.campaign'))}catch{campaign=decode(null)}
if(campaign.best.length||campaign.route.length>1)button('play').lastChild!.textContent='Continue';
let archive:Archive;try{archive=readDaily(localStorage.getItem('btd.web.daily'))}catch{archive={}}
try{const cached=localStorage.getItem(calendarKey);if(cached)activateCalendar(cached)}catch{ /* Bundled calendar remains available offline. */ }
let dailyMonth=localDate().slice(0,7);
fetch(basePath+'daily-calendar.v1.json',{cache:'no-store'}).then(async response=>{
 if(!response.ok)throw Error('Calendar unavailable');
 const raw=await response.text();activateCalendar(raw);
 try{localStorage.setItem(calendarKey,raw)}catch{ /* Bundled copy still works. */ }
 if(dialog('dailyList').open)listDailyDates();
}).catch(()=>{ /* Keep the last valid cached or bundled calendar. */ });
let daily:DailySession|undefined,mode:'solo'|'daily'|'challenge'|'practice'|'replay'|'rush'='solo';
let rush:RushState|undefined;
let rushSettings:RushSettings={duration:3,pace:'steady'};
function rushClock(seconds:number){return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`}
function rushDisplay(now=Date.now()){
 if(!rush)return;
 el('rushStats').hidden=false;
 el('rushTime').textContent=rushClock(rush.phase==='countdown'?rush.settings.duration*60:rushRemaining(rush.runDeadline,now));
 el('rushSolved').textContent=String(rush.solved);
 el('rushPoints').textContent=String(rush.points);
 el('rushMapTimeWrap').hidden=rush.mapDeadline===undefined;
 if(rush.mapDeadline!==undefined)el('rushMapTime').textContent=rushClock(rushRemaining(rush.mapDeadline,now));
 button('rushSkip').hidden=rush.phase!=='playing';
 if(rush.phase==='countdown')el('feedback').textContent=`Ready? ${rushRemaining(rush.countdownUntil,now)}`;
}
function rushFinished(){
 if(!rush)return;
 const best=saveRushBest(readRushBests(localStorage.getItem(rushKey)),rush);
 localStorage.setItem(rushKey,JSON.stringify(best));
 el('rushSummary').textContent=`${rush.points} points · ${rush.solved} maps solved · ${rush.perfect} perfect routes · ${rush.skipped} skipped or timed out`;
 el('rushRecord').textContent=`Best for ${rush.settings.duration} min · ${rush.settings.pace}: ${best[rushBestKey(rush.settings)]} points`;
 el('rushOutcome').textContent=rush.endReason==='pool'?'Pool complete!':'Time’s up!';
 if(!dialog('rushResult').open)dialog('rushResult').showModal();
}
function rushAdvance(action:RushAction,now=Date.now()){
 if(!rush)return;
 const prior=rush;rush=advanceRush(rush,action,now);
 if(rush.phase==='done'){if(prior.phase!=='done')rushFinished();rushDisplay(now);return}
 map=rushBoard(rush);route=rush.route;
 if(prior.index!==rush.index||prior.phase!==rush.phase)start();else render(rush.feedback);
 rushDisplay(now);
}
function rushTick(){
 if(!rush||rush.phase==='done')return;
 const now=Date.now(),before=rush;
 rush=reconcileRush(rush,now);
 if(rush.phase==='done'){rushFinished();rushDisplay(now);return}
 map=rushBoard(rush);route=rush.route;
 if(before.index!==rush.index||before.phase!==rush.phase)start();
 rushDisplay(now);
}
setInterval(rushTick,150);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)rushTick()});
window.addEventListener('focus',rushTick);
let practice:Practice|undefined,replayRoute:Route|undefined,replayStep=0,compareRoutes:Route[]=[];
let replayOptions:Route[]=[];
let replayReturn:{mode:'solo'|'daily'|'challenge';map:MapData;route:Route}|undefined;
let hintTarget=-1,hintMessage='',hintGeneration=0,blocked=false;
function clearHint(){hintGeneration++;hintTarget=-1;hintMessage='';blocked=false}
function analyze(show:boolean){if(mode!=='solo'&&mode!=='practice')return;const generation=hintGeneration;const solver=findHint(map,route,()=>{if(generation===hintGeneration){blocked=true;hintMessage='This route can’t be completed. Undo or Reset.';render()}});if(show){hintMessage='Finding a helpful next move…';render()}function search(){if(generation!==hintGeneration)return;let result=solver.next();const deadline=performance.now()+5;while(!result.done&&performance.now()<deadline)result=solver.next();if(!result.done){setTimeout(search,0);return}if('undo'in result.value){blocked=true;hintMessage=`This route can’t be completed. Undo ${result.value.undo} move${result.value.undo===1?'':'s'} or Reset.`}else if(show){hintTarget='next'in result.value?result.value.next:-1;hintMessage='next'in result.value?'Try the ringed intersection next.':'Your route is complete. Submit it!'}else hintMessage='';render()}setTimeout(search,0)}
let map: MapData = boards[campaign.index], route:Route=campaign.route;
function store(){localStorage.setItem('btd.web.campaign',encode(campaign));if(daily){archive[daily.date]=daily;localStorage.setItem('btd.web.daily',JSON.stringify(archive))}}
// Web players may explore every board. Levels beyond normal campaign progress
// use the shared preview path, which keeps earned unlocks and Continue intact.
function solo(action:Action){campaign=play(campaign,action,true);route=campaign.route;map=boards[campaign.index];store()}
function dailyAction(action:Parameters<typeof advanceDaily>[1]){if(!daily)return;daily=advanceDaily(daily,action);map=roundMap(daily,daily.phase==='second'||daily.phase==='done'?2:1);route=daily.route;store()}
let challenge: ReturnType<typeof openChallenge> | undefined;
let nodes: HTMLButtonElement[] = [];
let step = 0,
  pad = 0;
let zoom=1,panning=false,lastBoard='';
let finishing=false,finishTimer:number|undefined,finishRoute:Route|undefined,finishDone:(()=>void)|undefined;
function stopFinish(){clearTimeout(finishTimer);finishing=false;el('finishTools').hidden=true}
function completeFinish(){if(!finishing)return;stopFinish();route=finishRoute!;render();finishDone?.()}
function animateFinish(full:Route,done:()=>void){if(matchMedia('(prefers-reduced-motion: reduce)').matches){done();return}finishRoute=full;finishDone=done;finishing=true;el('finishTools').hidden=false;let step=0;function tick(){if(!finishing)return;route=full.slice(0,step+1);render();if(step<full.length-1){step++;finishTimer=window.setTimeout(tick,105)}else completeFinish()}tick()}
button('skipFinish').onclick=completeFinish;
const viewport=el('boardViewport');
function sizeBoard(){const fit=el('boardArea').clientWidth;board.style.width=`${Math.max(fit,(map.columns+0.2)*52)*zoom}px`;el('zoomLabel').textContent=`${Math.round(zoom*100)}%`;board.dataset.pan=String(panning);button('pan').setAttribute('aria-pressed',String(panning))}
button('zoomIn').onclick=()=>{zoom=Math.min(2.25,Math.round((zoom+0.25)*100)/100);sizeBoard()};
button('zoomOut').onclick=()=>{zoom=Math.max(1,Math.round((zoom-0.25)*100)/100);sizeBoard()};
button('pan').onclick=()=>{panning=!panning;sizeBoard();el('feedback').textContent=panning?'Pan the map now. Tap Pan map again to draw.':'Tap or drag from the van to draw.'};
const point = (i: number) => [pad + (i % map.columns) * step, pad + Math.floor(i / map.columns) * step];
const van =
  '<path fill="currentColor" stroke="none" d="M1 5h13v12H1zm14 4h4l4 5v3h-8z"/><circle cx="6" cy="18" r="2" fill="white"/><circle cx="18" cy="18" r="2" fill="white"/>';
const house = '<path d="M2 11 12 3l10 8M5 9v12h14V9M10 21v-7h4v7"/>';
const icon = (inside: string) => `<svg aria-hidden="true" viewBox="0 0 24 24">${inside}</svg>`;
const openingQuestions:Record<string,string>={
  'solo-002':'Can you visit all 3 houses in one trip back to ◆?',
  'solo-003':'Which house would you visit first? Remember to return to ◆.',
  'solo-004':'Which house could you visit on the way home to ◆?',
  'solo-005':'Can you spot 3 houses in a row? Finish at ◆.',
  'solo-006':'Which houses would you save for the trip back to ◆?',
  'solo-007':'Look for a shortcut across the map. Finish at ◆.',
  'solo-008':'You can use a street again. Visit every house and return to ◆.',
  'solo-009':'Can you link both groups of houses in one trip back to ◆?',
  'solo-010':'Plan a trip to all 6 houses. Where will you turn back toward ◆?',
};
function start() {
  stopFinish();
  if(mode==='solo'){map=boards[campaign.index];route=campaign.route}else if(mode==='daily'&&daily){map=roundMap(daily,daily.phase==='second'||daily.phase==='done'?2:1);route=daily.route}else if(mode==='rush'&&rush){map=rushBoard(rush);route=rush.route}else if(mode==='challenge')route=newRoute(map.depot);
  if(lastBoard!==map.id+map.revision){zoom=1;panning=false;lastBoard=map.id+map.revision}
  el('home').hidden = true;
  el('game').hidden = false;
  el('practiceTools').hidden=mode!=='practice';
  el('level').textContent=mode==='daily'?`Daily Detour · ${daily?.date} · Round ${daily?.phase==='second'||daily?.phase==='done'?2:1}`:mode==='rush'&&rush?`Detour Rush · Map ${rush.index+1} of ${rush.order.length}`:mode==='solo'?`Level ${campaign.index+1} of 100`:mode==='practice'?'Practice':mode==='replay'?'Replay':challenge?`Beat My Detour · Beat ${challenge.targetScore} streets`:'';
  el('rushStats').hidden=mode!=='rush';button('rushSkip').hidden=mode!=='rush'||rush?.phase!=='playing';
  board.dataset.board = map.id;
  board.dataset.revision = map.revision;
  el('viewControls').hidden=map.columns<=4&&map.rows<=4;
  sizeBoard();
  step = 100 / (map.columns + 0.2);
  pad = 0.6 * step;
  board.style.setProperty('--hit', `min(${step * 0.92}%, 80px)`);
  board.innerHTML = '<svg aria-hidden="true" viewBox="0 0 100 100"></svg>';
  nodes = Array.from({ length: map.rows * map.columns }, (_, i) => {
    const [x, y] = point(i);
    const b = document.createElement('button');
    b.style.left = x + '%';
    b.style.top = y + '%';
    b.dataset.node = String(i);
    b.onclick = () => move(i);
    board.append(b);
    return b;
  });
  render();
  nodes[map.depot].focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function render(error = '') {
  const state = inspect(map, route)!;
  const current = currentIntersection(route);
  const [pickup, recipient] = map.parcels?.[0] ?? [];
  const held = state.picked.includes(pickup);
  el('streets').textContent = String(streetCount(route));
  el('houses').textContent = state.delivered.length + ' / ' + map.houses.length;
  const rushLocked=mode==='rush'&&rush?.phase!=='playing';
  button('undo').disabled = button('reset').disabled = finishing||mode==='replay'||rushLocked||route.length <= (mode==='practice'?(practice?.prefix.length??1):1);
  button('submit').disabled = finishing||mode==='replay'||rushLocked||blocked||!state.complete;
  button('hint').hidden = mode!=='solo'&&mode!=='practice';
  const help = el('feedback');
  help.classList.toggle('bad', !!error);
  help.textContent =
    (mode==='rush'&&rush?.phase==='countdown'?`Ready? ${rushRemaining(rush.countdownUntil,Date.now())}`:mode==='rush'&&rush?.phase==='ack'?rush.feedback:blocked?hintMessage:error || hintMessage) ||
    (state.complete
      ? 'All delivered! Press Enter or select Submit Route.'
      : state.delivered.length === map.houses.length
        ? 'All delivered! Return to the teal depot.'
        : pickup !== undefined && !held
          ? 'Pick up the purple parcel A before visiting house A.'
          : held && !state.delivered.includes(recipient)
            ? 'Parcel collected. Deliver it to house A.'
            : map.singleUse
              ? route.length===1?'Use each street once. You can visit a dot again.':'× means used. Take a different street.'
            : map.bridges?.length
              ? state.used.length?'Bridge closed! Find another way or Undo.':'Blue bridges marked 1 can be crossed only once.'
              : map.oneWay?.length
                ? map.id==='solo-016'&&route.length===1?'Follow the arrow left. The other street is your way home.':'Follow the arrows on one-way streets.'
                : challenge
                  ? 'Go around striped barriers and return to the depot.'
                  : route.length === 1
                    ? map.id==='solo-001'?'Tap the yellow ring for your first move. Visit all houses and return to ◆.':openingQuestions[map.id]??'Tap a neighboring dot, drag from the van, or use the arrow keys.'
                    : 'Visit every house and return to the teal depot.');

  // Draw the roads from actual edge IDs, with the player's path above them.
  const segment = (a: number, b: number, color: string, width: number) => {
    const [x, y] = point(a),
      [u, v] = point(b);
    return `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
  };
  let drawing = '';
  for (const edge of map.streets) {
    const [a, b] = endpoints(edge);
    drawing += segment(a, b, '#fdf7e4', step * 0.35);
  }
  const usedStreets=new Set(traveled(route));
  for (let i = 1; i < route.length; i++) drawing += segment(route[i - 1], route[i], '#117c70', step * 0.14);
  for (const edge of map.streets) {
    const [a, b] = endpoints(edge),
      [x, y] = point(a),
      [u, v] = point(b);
    const pos = `translate(${(x + u) / 2} ${(y + v) / 2})`;
    if (map.closed.includes(edge) || state.used.includes(edge)) {
      drawing += `<g data-barrier="${edge}" transform="${pos} rotate(${y === v ? 90 : 0})"><rect x="-4.5" y="-2.2" width="9" height="4.4" fill="#b6421c" stroke="#fff" stroke-width=".55" rx="1"/><path d="M-3 1.65l1-3.3M-.5 1.65l1-3.3M2 1.65l1-3.3" stroke="white" stroke-width="1.2"/></g>`;
    } else if(map.singleUse&&usedStreets.has(edge)){
      drawing += `<g transform="${pos}"><circle r="2.5" fill="#3c514c"/><text y="1.4" text-anchor="middle" fill="white" font-size="4.3">×</text></g>`;
    } else if (map.bridges?.includes(edge)) {
      drawing += `<g transform="${pos}"><circle r="3.1" fill="#245794"/><text font-size="4.6" y="1.6" text-anchor="middle" fill="white">1</text></g>`;
    } else {
      const direction = map.oneWay?.find(([from, to]) => street(from, to) === edge);
      if (direction) {
        const [from, to] = direction;
        drawing += `<path transform="${pos} rotate(${(x === u ? 90 : 0) + (from > to ? 180 : 0)})" d="M-2.5 0h5M0-2l2.5 2L0 2" fill="none" stroke="#193b36" stroke-width="1.2" stroke-linecap="round"/>`;
      }
    }
  }
  board.querySelector('svg')!.innerHTML = drawing;
  nodes.forEach((b, i) => {
    const here = i === current,
      depot = i === map.depot,
      home = map.houses.includes(i),
      delivered = state.delivered.includes(i),
      parcel = i === pickup && !held;
    const kind = depot
      ? 'Depot'
      : home
        ? 'House' + (i === recipient ? ' A' : '')
        : parcel
          ? 'Parcel A'
          : 'Intersection';
    const label = `${kind}, row ${Math.floor(i / map.columns) + 1}, column ${(i % map.columns) + 1}`;
    const [cx, cy] = point(current),
      [tx, ty] = point(i);
    const reason =
      Math.abs(cx - tx) + Math.abs(cy - ty) < step * 1.1 && !here ? rejection(map, route, i) : '';
    b.setAttribute(
      'aria-label',
      [label, delivered ? 'delivered' : '', here ? 'current position' : '', reason]
        .filter(Boolean)
        .join(', '),
    );
    const classes = [
      'node',
      here || home || depot || parcel ? 'land' : '',
      depot ? 'depot' : '',
      here ? 'active' : '',
      parcel || i === recipient ? 'parcel' : '',
    ].join(' ');
    const glyph = here ? icon(van) : depot ? '◆' : home ? icon(house) : parcel ? 'A' : '';
    b.dataset.hint=String(i===hintTarget||(mode==='solo'&&map.id==='solo-001'&&route.length===1&&i===map.depot-1));
   b.innerHTML =
      `<span class="${classes}">${glyph}</span>` +
      (delivered || i === recipient ? `<span class="mark">${delivered ? '✓' : 'A'}</span>` : '');
  });
}
function move(i:number){if(finishing||mode==='replay'||blocked||(mode==='practice'&&practice?.total!==undefined)||mode==='daily'&&daily?.phase!=='first'&&daily?.phase!=='second')return;if(mode==='rush'){rushAdvance({move:i});return}const reason=rejection(map,route,i);if(!reason){if(mode==='solo')solo({move:i});else if(mode==='daily')dailyAction({move:i});else if(mode==='practice'&&practice){practice=practiceMove(practice,{move:i});route=practice.route}else route=[...route,i];clearHint();render();if(route.length>1)analyze(false)}else render(reason)}
function undo(){if(finishing||mode==='replay')return;if(mode==='rush'){rushAdvance('undo');return}if(mode==='solo')solo('undo');else if(mode==='daily')dailyAction('undo');else if(mode==='practice'&&practice){practice=practiceMove(practice,'undo');route=practice.route}else route=undoRoute(route);clearHint();render();if(route.length>1)analyze(false)}
button('undo').onclick=undo;
button('reset').onclick=()=>{if(finishing||mode==='replay')return;if(mode==='rush'){rushAdvance('reset');return}if(mode==='solo')solo('reset');else if(mode==='daily')dailyAction('reset');else if(mode==='practice'&&practice){practice=practiceMove(practice,'reset');route=practice.route}else route=newRoute(map.depot);clearHint();render()};
button('play').onclick=()=>{rush=undefined;clearHint();mode='solo';solo('continue');start()};
function listLevels(){const root=el('chapterList');root.replaceChildren();const needs=el<HTMLInputElement>('needsMedal').checked;for(const chapter of chapterProgress(campaign.best,true)){const visible=chapter.levels.filter(level=>!needs||level.needsMedal);if(!visible.length)continue;const sec=document.createElement('section');const title=document.createElement('h3');title.textContent=`${chapter.icon} ${chapter.name} · ${chapter.completed}/${chapter.levels.length} complete · ${chapter.medals} medals`;sec.append(title);const row=document.createElement('div');for(const level of visible){const b=document.createElement('button');const preview=level.index>campaign.best.length;b.textContent=`${level.perfect?'🏅':level.completed?'✓':preview?'◇':'▶'} ${level.index+1}`;b.setAttribute('aria-label',`Level ${level.index+1}, ${level.perfect?'perfect':level.completed?'completed':preview?'practice':'available'}`);b.onclick=()=>{rush=undefined;clearHint();mode='solo';practice=undefined;solo({open:level.index});dialog('levels').close();replayTools.hidden=true;start()};row.append(b)}sec.append(row);root.append(sec)}if(!root.children.length)root.textContent='No completed levels need a medal yet.'}
function openLevels(){listLevels();if(!dialog('levels').open)dialog('levels').showModal()}
el<HTMLAnchorElement>('levelsOpen').onclick=(event)=>{event.preventDefault();if(location.pathname!==levelsPath)history.pushState({},'',levelsPath);openLevels()};
el<HTMLInputElement>('needsMedal').onchange=listLevels;
button('continue').onclick=()=>{rush=undefined;clearHint();mode='solo';practice=undefined;solo('continue');dialog('levels').close();replayTools.hidden=true;start()};
window.addEventListener('popstate',()=>{if(location.pathname===levelsPath)openLevels();else if(dialog('levels').open)dialog('levels').close()});
if(location.pathname===levelsPath||location.pathname===levelsPath.slice(0,-1))openLevels();
function openDailyDate(date:string){
 if(!canOpenDailyDate(date))return;
 rush=undefined;clearHint();daily=archive[date]??begin(date);archive[date]=daily;mode='daily';
 dialog('dailyList').close();replayTools.hidden=true;store();start();
 if(daily.phase==='done'||daily.phase==='break'||daily.phase==='finished')showDailyResult();
}
function listDailyDates(){
 const root=el('dailyChoices');root.replaceChildren();const today=localDate();
 const todayButton=document.createElement('button');todayButton.className='daily-today';
 const current=archive[today];
 todayButton.textContent=`Today’s Map · ${boardOn(today).id} · ${current?.phase==='done'||current?.phase==='finished'?'View results':current?'Resume':'Start'}`;
 todayButton.onclick=()=>openDailyDate(today);root.append(todayButton);
 const older=Object.values(archive).filter(item=>item.date!==today&&unfinished(item)).sort((a,b)=>b.date.localeCompare(a.date));
 if(older.length){const heading=document.createElement('p');heading.textContent='Unfinished maps';root.append(heading);for(const item of older){const b=document.createElement('button');b.textContent=`Resume ${item.date} · ${item.id}`;b.onclick=()=>openDailyDate(item.date);root.append(b)}}
 const nav=document.createElement('div');nav.className='daily-month-nav';
 const prev=document.createElement('button');prev.textContent='← Previous month';prev.disabled=dailyMonth<=firstDailyDate.slice(0,7);prev.onclick=()=>{dailyMonth=shiftMonth(dailyMonth,-1);listDailyDates()};
 const maxMonth=[today.slice(0,7),activeCalendar().assignments.at(-1)!.date.slice(0,7)].sort().at(-1)!;
 const next=document.createElement('button');next.textContent='Next month →';next.disabled=dailyMonth>=maxMonth;next.onclick=()=>{dailyMonth=shiftMonth(dailyMonth,1);listDailyDates()};
 const label=document.createElement('strong');label.textContent=new Date(dailyMonth+'-01T00:00:00Z').toLocaleString(undefined,{month:'long',year:'numeric',timeZone:'UTC'});
 nav.append(prev,label,next);root.append(nav);
 const legend=document.createElement('p');legend.className='daily-legend';legend.textContent='● Available  ◔ In progress  ✓ Completed  🔒 Opens 00:00 UTC';root.append(legend);
 const grid=document.createElement('div');grid.className='daily-grid';
 for(const name of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']){const span=document.createElement('span');span.className='daily-weekday';span.textContent=name;grid.append(span)}
 for(const date of monthDates(dailyMonth)){
  if(!date){grid.append(document.createElement('span'));continue}
  const old=archive[date],future=date>today,available=canOpenDailyDate(date);
  const state=!available?future?'future':'unavailable':old?.phase==='done'||old?.phase==='finished'?'completed':old?'in progress':'available';
  const symbol=state==='completed'?'✓':state==='in progress'?'◔':available?'●':'🔒';
  const cell=document.createElement('button');cell.className='daily-day';cell.dataset.state=state;cell.dataset.date=date;
  cell.setAttribute('aria-label',`${date}, ${state}${available&&dailySource(date)==='offline rotation'?', offline rotation':''}`);
  cell.innerHTML=`<span>${Number(date.slice(-2))}</span><small aria-hidden="true">${symbol}</small>`;
  cell.disabled=!available;cell.onclick=()=>openDailyDate(date);grid.append(cell);
 }
 root.append(grid);
 if(dailySource(today)==='offline rotation'){const note=document.createElement('p');note.textContent='Today uses the offline rotation until a newer schedule is available.';root.append(note)}
}
button('dailyOpen').onclick=()=>{dailyMonth=localDate().slice(0,7);listDailyDates();dialog('dailyList').showModal()};
function updateRushBest(){const settings={duration:Number(document.querySelector<HTMLInputElement>('input[name="rushDuration"]:checked')!.value) as RushSettings['duration'],pace:document.querySelector<HTMLInputElement>('input[name="rushPace"]:checked')!.value as RushSettings['pace']};rushSettings=settings;const best=readRushBests(localStorage.getItem(rushKey));el('rushBest').textContent=`Best for these settings: ${best[rushBestKey(settings)]??'—'} points`}
button('rushOpen').onclick=()=>{updateRushBest();dialog('rushSetup').showModal()};
for(const option of document.querySelectorAll<HTMLInputElement>('#rushSetup input[type="radio"]')) option.onchange=updateRushBest;
function beginRush(){const now=Date.now();rush=createRush(rushSettings,now,now^Math.floor(Math.random()*0xffffffff));mode='rush';dialog('rushSetup').close();dialog('rushResult').close();clearHint();replayTools.hidden=true;start();rushDisplay(now)}
button('rushStart').onclick=beginRush;button('rushAgain').onclick=beginRush;
button('rushChange').onclick=()=>{dialog('rushResult').close();updateRushBest();dialog('rushSetup').showModal()};
button('rushSkip').onclick=()=>rushAdvance('skip');
function refreshAtUtcMidnight(){const now=Date.now(),next=Math.floor(now/86400000+1)*86400000;setTimeout(()=>{if(dialog('dailyList').open){dailyMonth=localDate().slice(0,7);listDailyDates()}refreshAtUtcMidnight()},Math.max(50,next-now+50))}
refreshAtUtcMidnight();
button('hint').onclick=()=>{if(finishing||mode!=='solo'&&mode!=='practice')return;clearHint();analyze(true)};
button('copyCode').onclick=async()=>{const field=el<HTMLTextAreaElement>('shareCode');try{await navigator.clipboard.writeText(field.value);el('copyStatus').textContent='Code copied.'}catch{field.select();el('copyStatus').textContent='Select and copy the code above.'}};
el('entry').querySelector('form')!.onsubmit = (e) => {
  e.preventDefault();
  try {
    rush=undefined;mode='challenge';challenge = openChallenge(el<HTMLTextAreaElement>('code').value);
    map = challenge.map;
    dialog('entry').close();
    start();
  } catch (err) {
    el('error').textContent = (err as Error).message;
  }
};
function addResultAction(label:string,fn:()=>void){const b=document.createElement('button');b.textContent=label;b.onclick=fn;el('resultExtra').append(b)}
let replayPractice=false;
let replayTimer:number|undefined,replayPlaying=true;
function launchReplay(options:Route[],practise:boolean,comparison=false){if(!options.length)return;clearHint();replayReturn={mode:mode as 'solo'|'daily'|'challenge',map,route};compareRoutes=comparison?options:[];replayOptions=options;replayRoute=options[0];replayStep=0;replayPlaying=true;replayPractice=practise;dialog('result').close();showReplay()}
function showReplay(){if(!replayRoute)return;clearTimeout(replayTimer);const entering=mode!=='replay';mode='replay';route=replayRoute.slice(0,replayStep+1);if(entering)start();else render();el('replayStatus').textContent=`${compareRoutes.length?(replayRoute===compareRoutes[0]?'Previous Best':'New Best'):(replayOptions.length>1?'One of the shortest routes':'Shortest route')} · Step ${replayStep}/${replayRoute.length-1} · ${inspect(map,route)!.delivered.length}/${map.houses.length} houses`;replayTools.hidden=false;button('switchRoute').hidden=replayOptions.length<2;button('switchRoute').textContent=compareRoutes.length?(replayRoute===compareRoutes[0]?'New Best':'Previous Best'):'Another Best Route';button('practice').hidden=!replayPractice;button('playPause').textContent=replayStep===replayRoute.length-1?'Watch Again':replayPlaying?'Pause':'Play';if(replayPlaying&&replayStep<replayRoute.length-1)replayTimer=window.setTimeout(()=>{replayStep++;showReplay()},replayStep?480:850)}
function showDailyResult(){if(!daily)return;el('resultExtra').replaceChildren();el('outcome').textContent=daily.phase==='break'?'Round 1 complete':'Daily Detour complete';el('score').textContent=`Round 1: ${daily.scores[0]} streets · Shortest: ${roundMap(daily,1).shortest}`;el('target').textContent=daily.phase==='done'?`Round 2: ${daily.scores[1]} streets · Shortest: ${roundMap(daily,2).shortest}`:daily.phase==='break'?`A street from your route will close in both directions.`:'';button('again').hidden=true;for(const round of (daily.phase==='done'?[1,2]:[1]) as (1|2)[]){addResultAction(`Show Best Route · Round ${round}`,()=>{const selected=roundMap(daily!,round);map=selected;launchReplay([...selected.examples],false)})}if(daily.phase==='break'){const edge=choose(roundMap(daily,1) as DailyMap,daily.route);if(edge){el('target').textContent=`Street ${edge} from your route closes in both directions. Find another way.`;addResultAction('Play the Detour',()=>{dialog('result').close();dailyAction('detour');start()})}else addResultAction('Finish Daily Detour',()=>{dialog('result').close();dailyAction('finish');showDailyResult()})}else if(daily.phase==='done'&&daily.closure){addResultAction('Challenge a Friend',()=>{el<HTMLTextAreaElement>('shareCode').value=generateChallengeCode(roundMap(daily!,2),daily!.closure!,daily!.scores[1],daily!.route);el('copyStatus').textContent='';dialog('share').showModal()})}dialog('result').showModal()}
function resultActions(){el('resultExtra').replaceChildren();button('again').hidden=mode==='practice';if(mode==='solo'){if(campaign.index<99)addResultAction('Next Level',()=>{dialog('result').close();clearHint();solo('next');start()});addResultAction('Show Best Route',()=>launchReplay([...map.examples],true));if(campaign.improvement){const {previous,route:old}=campaign.improvement;const current=score(map,route)!;const p=document.createElement('p');p.textContent=`Previous best: ${previous} · New best: ${current} · ${previous-current} streets saved`;el('resultExtra').prepend(p);if(old)addResultAction('Compare Routes',()=>launchReplay([old,route],true,true))}}else if(mode==='practice'){addResultAction('Back to Replay',()=>{dialog('result').close();practice=undefined;showReplay()});addResultAction('Try From Start',()=>{dialog('result').close();practice=undefined;replayTools.hidden=true;mode='solo';solo('replay');start()})}}
button('submit').onclick=()=>{if(mode==='rush'){rushAdvance('submit');return}const total=score(map,route);if(total===null||mode==='replay'||finishing)return;clearHint();if(mode==='solo')solo('submit');else if(mode==='daily'){dailyAction('submit');showDailyResult();return}else if(mode==='practice'&&practice){practice=practiceMove(practice,'submit');practiceTools.hidden=true}el('outcome').textContent=total===map.shortest?'Perfect route!':'Deliveries complete!';el('score').textContent=`${total} streets · Shortest: ${map.shortest}`;el('target').textContent=mode==='solo'?`Personal best: ${campaign.best[campaign.index]}${campaign.best[campaign.index]===map.shortest?' · 🏅 Perfect Route Medal':''}${campaign.improvement?` · ${campaign.improvement.previous-total} streets saved`:''}`:mode==='practice'?'Practice only · progress unchanged':challenge?`Target to beat: ${challenge.targetScore}`:'';resultActions();if(mode==='solo')animateFinish(route,()=>dialog('result').showModal());else dialog('result').showModal()};
button('again').onclick=()=>{dialog('result').close();if(mode==='solo')solo('replay');else route=newRoute(map.depot);clearHint();start()};
const replayTools=document.createElement('div');replayTools.id='replayTools';replayTools.hidden=true;replayTools.innerHTML='<span id="replayStatus"></span><button id="playPause">Pause</button><button id="previousStep">Previous Step</button><button id="nextStep">Next Step</button><button id="switchRoute">Another Route</button><button id="practice">Try a Different Turn</button><button id="exitReplay">Exit Replay</button>';el('boardArea').after(replayTools);
const practiceTools=document.createElement('div');practiceTools.id='practiceTools';practiceTools.hidden=true;practiceTools.innerHTML='<span>Practice · Progress unchanged</span><button id="practiceBack">Back to Replay</button><button id="practiceStart">Try From Start</button>';replayTools.after(practiceTools);
button('practiceBack').onclick=()=>{practice=undefined;showReplay()};
button('practiceStart').onclick=()=>{practice=undefined;replayTools.hidden=true;mode='solo';solo('replay');start()};
button('playPause').onclick=()=>{if(replayStep===replayRoute!.length-1){replayStep=0;replayPlaying=true}else replayPlaying=!replayPlaying;showReplay()};button('previousStep').onclick=()=>{replayPlaying=false;replayStep=Math.max(0,replayStep-1);showReplay()};button('nextStep').onclick=()=>{replayPlaying=false;replayStep=Math.min(replayRoute!.length-1,replayStep+1);showReplay()};button('switchRoute').onclick=()=>{if(replayOptions.length){replayRoute=replayOptions[(replayOptions.indexOf(replayRoute!)+1)%replayOptions.length];replayStep=0;replayPlaying=true;showReplay()}};button('practice').onclick=()=>{clearTimeout(replayTimer);replayPlaying=false;practice=branch(map,replayRoute!,replayStep);mode='practice';route=practice.route;replayTools.hidden=true;start()};button('exitReplay').onclick=()=>{clearTimeout(replayTimer);replayTools.hidden=true;if(!replayReturn)return;mode=replayReturn.mode;map=replayReturn.map;route=replayReturn.route;practice=undefined;start();if(mode==='daily')showDailyResult();else dialog('result').showModal()};
document.addEventListener('keydown', (e) => {
  if (el('game').hidden || mode==='replay' || document.querySelector('dialog[open]') || e.metaKey || e.altKey || e.ctrlKey)
    return;
  if (e.key === 'Enter') {
    const target = e.target;
    // Keep native Enter behavior on other controls; the map's focused dots
    // use Enter as a shortcut for the enabled Submit Route action.
    if (target instanceof HTMLElement && target.closest('button,a,input,select,textarea,[contenteditable="true"]') && !target.closest('#board')) return;
    e.preventDefault();
    if (!button('submit').disabled) button('submit').click();
    return;
  }
  const moves: Record<string, number> = {
    ArrowUp: -map.columns,
    ArrowDown: map.columns,
    ArrowLeft: -1,
    ArrowRight: 1,
  };
  if (e.key === 'Backspace') {
    e.preventDefault();
    undo();
  } else if (e.key in moves) {
    e.preventDefault();
    move(currentIntersection(route) + moves[e.key]);
  } else return;
  nodes[currentIntersection(route)].focus({ preventScroll: true });
});

// Only the current endpoint captures a pointer. Neighbor buttons keep native click and keyboard input.
let drag:
  | { id: number; x: number; y: number; pitch: number; stroke: ReturnType<typeof startStroke> }
  | undefined;
let panDrag:{id:number;x:number;y:number;left:number;top:number}|undefined;
board.onpointerdown = (e) => {
  if(panning){if(e.pointerType==='mouse'){panDrag={id:e.pointerId,x:e.clientX,y:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};board.setPointerCapture(e.pointerId)}return}
  if(mode==='replay'||mode==='rush'&&rush?.phase!=='playing')return;
  if (!e.isPrimary) {
    drag?.stroke.stop();
    return;
  }
  const b = nodes[currentIntersection(route)];
  if (e.button !== 0 || e.target !== b) return;
  const r = b.getBoundingClientRect();
  drag = {
    id: e.pointerId,
    x: r.x + r.width / 2,
    y: r.y + r.height / 2,
    pitch: (board.getBoundingClientRect().width * step) / 100,
    stroke: startStroke(map, route),
  };
  board.setPointerCapture(e.pointerId);
};
function trace(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id || mode==='replay'||blocked||mode==='rush'&&rush?.phase!=='playing') return;
  const { x, y, pitch, stroke } = drag;
  const { moves, feedback } = stroke.trace((e.clientX - x) / pitch, (e.clientY - y) / pitch);
  if (moves.length || feedback) {
    const rushIndex=rush?.index;
    for(const move of moves){if(mode==='rush'&&rush?.index!==rushIndex)break;if(mode==='solo')solo({move});else if(mode==='daily')dailyAction({move});else if(mode==='rush')rushAdvance({move});else if(mode==='practice'&&practice){practice=practiceMove(practice,{move});route=practice.route}else route=[...route,move]}
    if(mode==='rush'&&rush?.index!==rushIndex){drag=undefined;return}
    if(moves.length)clearHint();
    render(feedback);
    if(moves.length&&route.length>1)analyze(false);
  }
}
board.onpointermove = (e)=>{if(panDrag?.id===e.pointerId){viewport.scrollLeft=panDrag.left+panDrag.x-e.clientX;viewport.scrollTop=panDrag.top+panDrag.y-e.clientY;return}trace(e)};
board.onpointerup = (e) => {
  if(panDrag?.id===e.pointerId)panDrag=undefined;
  trace(e);
  if (drag?.id === e.pointerId) drag = undefined;
};
board.onlostpointercapture = (e) => {
  if(panDrag?.id===e.pointerId)panDrag=undefined;
  if (drag?.id === e.pointerId) drag = undefined;
};
