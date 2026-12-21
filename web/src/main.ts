import './style.css';
import { boards, score, type MapData } from '../../app/src/solo.ts';
import {
  newRoute,
  undoRoute,
  currentIntersection,
  streetCount,
  street,
  endpoints,
  type Route,
} from '../../app/src/game.ts';
import { inspect, rejection } from '../../app/src/rules.ts';
import { startStroke } from '../../app/src/draw.ts';
import { openChallenge } from './challenge.ts';
import { neighborhood } from './art.ts';

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const button = (id: string) => el<HTMLButtonElement>(id);
const dialog = (id: string) => el<HTMLDialogElement>(id);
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
let map: MapData = boards[0],
  route: Route = newRoute(map.depot);
let challenge: ReturnType<typeof openChallenge> | undefined;
let nodes: HTMLButtonElement[] = [];
let step = 0,
  pad = 0;
const point = (i: number) => [pad + (i % map.columns) * step, pad + Math.floor(i / map.columns) * step];
const van =
  '<path fill="currentColor" stroke="none" d="M1 5h13v12H1zm14 4h4l4 5v3h-8z"/><circle cx="6" cy="18" r="2" fill="white"/><circle cx="18" cy="18" r="2" fill="white"/>';
const house = '<path d="M2 11 12 3l10 8M5 9v12h14V9M10 21v-7h4v7"/>';
const icon = (inside: string) => `<svg aria-hidden="true" viewBox="0 0 24 24">${inside}</svg>`;
function start() {
  route = newRoute(map.depot);
  el('home').hidden = true;
  el('game').hidden = false;
  el('level').textContent = challenge
    ? `Beat My Detour · Beat ${challenge.targetScore} streets`
    : 'Level 1 · First delivery';
  board.dataset.board = map.id;
  board.dataset.revision = map.revision;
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
  button('undo').disabled = button('reset').disabled = route.length === 1;
  button('submit').disabled = !state.complete;
  const help = el('feedback');
  help.classList.toggle('bad', !!error);
  help.textContent =
    error ||
    (state.complete
      ? 'All delivered! Submit your route.'
      : state.delivered.length === map.houses.length
        ? 'All delivered! Return to the teal depot.'
        : pickup !== undefined && !held
          ? 'Pick up the purple parcel A before visiting house A.'
          : held && !state.delivered.includes(recipient)
            ? 'Parcel collected. Deliver it to house A.'
            : map.bridges?.length
              ? 'Blue bridges marked 1 can be crossed only once.'
              : map.oneWay?.length
                ? 'Follow the arrows on one-way streets.'
                : challenge
                  ? 'Go around striped barriers and return to the depot.'
                  : route.length === 1
                    ? 'Tap a neighboring dot, drag from the van, or use the arrow keys.'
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
  for (let i = 1; i < route.length; i++) drawing += segment(route[i - 1], route[i], '#117c70', step * 0.14);
  for (const edge of map.streets) {
    const [a, b] = endpoints(edge),
      [x, y] = point(a),
      [u, v] = point(b);
    const pos = `translate(${(x + u) / 2} ${(y + v) / 2})`;
    if (map.closed.includes(edge) || state.used.includes(edge)) {
      drawing += `<g data-barrier="${edge}" transform="${pos} rotate(${y === v ? 90 : 0})"><rect x="-4.5" y="-2.2" width="9" height="4.4" fill="#b6421c" stroke="#fff" stroke-width=".55" rx="1"/><path d="M-3 1.65l1-3.3M-.5 1.65l1-3.3M2 1.65l1-3.3" stroke="white" stroke-width="1.2"/></g>`;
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
    b.innerHTML =
      `<span class="${classes}">${glyph}</span>` +
      (delivered || i === recipient ? `<span class="mark">${delivered ? '✓' : 'A'}</span>` : '');
  });
}
function move(i: number) {
  const reason = rejection(map, route, i);
  if (!reason) route = [...route, i];
  render(reason);
}
function undo() {
  route = undoRoute(route);
  render();
}
button('undo').onclick = undo;
button('reset').onclick = start;
button('play').onclick = () => {
  challenge = undefined;
  map = boards[0];
  start();
};
el('entry').querySelector('form')!.onsubmit = (e) => {
  e.preventDefault();
  try {
    challenge = openChallenge(el<HTMLTextAreaElement>('code').value);
    map = challenge.map;
    dialog('entry').close();
    start();
  } catch (err) {
    el('error').textContent = (err as Error).message;
  }
};
button('submit').onclick = () => {
  const total = score(map, route);
  if (total === null) return;
  el('outcome').textContent = total === map.shortest ? 'Perfect route!' : 'Deliveries complete!';
  el('score').textContent = `${total} streets · Shortest: ${map.shortest}`;
  el('target').textContent = challenge
    ? total < challenge.targetScore
      ? 'You beat the detour!'
      : total === challenge.targetScore
        ? 'You tied the challenge.'
        : 'Target to beat: ' + challenge.targetScore
    : '';
  dialog('result').showModal();
  button('again').focus();
};
button('again').onclick = () => {
  dialog('result').close();
  start();
};
document.addEventListener('keydown', (e) => {
  if (el('game').hidden || document.querySelector('dialog[open]') || e.metaKey || e.altKey || e.ctrlKey)
    return;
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
board.onpointerdown = (e) => {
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
  if (!drag || e.pointerId !== drag.id) return;
  const { x, y, pitch, stroke } = drag;
  const { moves, feedback } = stroke.trace((e.clientX - x) / pitch, (e.clientY - y) / pitch);
  if (moves.length || feedback) {
    route = [...route, ...moves];
    render(feedback);
  }
}
board.onpointermove = trace;
board.onpointerup = (e) => {
  trace(e);
  if (drag?.id === e.pointerId) drag = undefined;
};
board.onlostpointercapture = (e) => {
  if (drag?.id === e.pointerId) drag = undefined;
};
