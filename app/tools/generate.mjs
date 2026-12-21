import { writeFileSync } from 'node:fs';
import { grid, street, endpoints } from '../src/game.ts';
import { createHash } from 'node:crypto';
import { examples, solve, validate, canonical } from './solver.mjs';
let seed = 78123;
function random(n) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return Math.floor((seed / 4294967296) * n);
}
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
function level(n, depot, houses, closed = []) {
  return { rows: n, columns: n, streets: grid(n, n), depot, houses, closed };
}
const maps = [
  [0, 3, 12],
  [14, 13, 9],
  [7, 5, 13],
  [11, 10, 6, 4],
  [12, 8, 9, 10],
  [3, 2, 5, 9, 13],
  [12, 8, 6, 11],
  [2, 6, 10, 14],
  [3, 4, 5, 9, 13],
  [1, 3, 5, 8, 10, 12],
].map((h) => level(4, 15, h));
const seen = new Set(maps.map(canonical));
// Alternate open blocks, staggered barriers and cross-town cuts with limited crossings.
function build(n, count, stops, blocks, pattern, minLength, penalty) {
  const all = grid(n, n);
  for (let attempt = 0; attempt < 1500; attempt++) {
    const nodes = shuffle(Array.from({ length: n * n }, (_, i) => i));
    const depot = nodes.pop(),
      houses = nodes.slice(0, stops);
    const cut = 1 + random(n - 3),
      row = 1 + random(n - 3);
    const edges = shuffle([...all]);
    const wall = edges.filter((e) => {
      const [a, b] = endpoints(e);
      return (
        (pattern % 2 === 1 && b === a + 1 && a % n === cut) ||
        (pattern >= 2 && b === a + n && Math.floor(a / n) === row)
      );
    });
    const closed = [...new Set([...wall.slice(0, Math.min(blocks, n - 1)), ...edges])].slice(0, blocks);
    const map = level(n, depot, houses, closed);
    const reached = new Set([depot]);
    const links = all.filter((e) => !closed.includes(e)).map(endpoints);
    for (const v of reached)
      for (const [a, b] of links) {
        if (v === a) reached.add(b);
        if (v === b) reached.add(a);
      }
    if (reached.size !== n * n) continue;
    const path = solve(map);
    if (path.length - 1 < minLength) continue;
    if (penalty && path.length - solve({ ...map, closed: [] }).length < penalty) continue;
    const key = canonical(map);
    if (seen.has(key)) continue;
    seen.add(key);
    return { ...map, shortest: path.length - 1 };
  }
  throw Error('No candidate ' + [n, count, stops, blocks, pattern, minLength, penalty]);
}
maps.push(level(5, 24, [0, 4, 20]));
for (const [n, count, start, end, maxClosed, min] of [
  [5, 19, 3, 5, 5, 14],
  [6, 25, 5, 6, 9, 18],

]) {
  const group = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const blocks = Math.round((n === 5 ? 0 : n - 3) * (1 - t) + t * maxClosed);
    const penalty = blocks >= 4 ? 2 : 0;
    group.push(
      build(
        n,
        i,
        start + Math.floor(t * (end - start + 0.99)),
        blocks,
        i % 4,
        min + 2 * Math.floor(t * (n - 3)),
        penalty,
      ),
    );
  }
  const rank = (m) => m.shortest + 2 * m.houses.length + m.closed.length;
  maps.push(...group.sort((a, b) => rank(a) - rank(b)));
}
// Keep the original selection and ordering for the first 47 levels.
maps.length = 47;
maps[29].closed = maps[29].closed.filter(edge => edge !== '17-18');
seed = 819828518;
// Each lesson gets two single-mechanic practice levels before mixing rules.
const lessons = {
  16: {
    ...level(4, 15, [12, 0, 3]),
    oneWay: [
      [15, 14],
      [11, 15],
    ],
  },
  18: {
    ...level(5, 24, [1, 9, 15, 20]),
    oneWay: [
      [24, 23],
      [15, 10],
      [1, 2],
    ],
  },
  39: {
    ...level(6, 35, [2, 5, 13, 24, 30], [street(6, 12), street(14, 15)]),
    parcels: [[19, 13]],
    oneWay: [
      [35, 34],
      [2, 3],
    ],
  },
  36: { ...level(4, 15, [14, 0, 3], [street(11, 15)]), parcels: [[12, 14]] },
  48: { ...level(4, 15, [14, 12, 8, 7]), bridges: [street(14, 15)] },
  49: { ...level(5, 24, [20, 1, 9, 13]), bridges: [street(10, 11)] },
  50: { ...level(5, 24, [0, 4, 20, 12], ['6-7', '17-18']), bridges: [street(11, 12)] },
  51: { ...level(4, 15, [12, 0, 3]), singleUse: true },
};

// Grow a guaranteed delivery circuit by folding its sides into the grid.
// Add alternate paths between circuit vertices, bounding the number of
// independent loops rather than imposing a time limit on the solver.
function district(k) {
  const n = k <= 53 ? 5 : k <= 55 ? 6 : k <= 80 ? 7 : 8;
  const all = grid(n, n);
  const nodes = Array.from({ length: n * n }, (_, i) => i);
  const neighbors = nodes.map((v) => all.map(endpoints).filter(e => e.includes(v)).map(([a,b]) => v === a ? b : a));
  const stops = k <= 55 ? k - 48 : k <= 80 ? 6 + Math.floor((k-56)/12) : 7 + Math.floor((k-81)/8);
  const folds = k <= 55 ? k-52 : k <= 80 ? 2 + Math.floor((k-56)/4) : 5 + Math.floor((k-81)/3);
  for (let attempt=0; attempt<1000; attempt++) {
    const circuit = nodes.filter(i => i < n);
    for (let i = 1; i < n; i++) circuit.push(i*n+n-1);
    for (let i = n*n-2; i >= n*(n-1); i--) circuit.push(i);
    for (let i = n-2; i > 0; i--) circuit.push(i*n);
    for (let j=0; j<folds; j++) {
      const bends = circuit.flatMap((a,i) => {
        const b = circuit[(i+1)%circuit.length];
        return neighbors[a].filter(c => !circuit.includes(c) && !circuit.includes(c+b-a) &&
          neighbors[b].includes(c+b-a) && neighbors[c].includes(c+b-a)).map(c => [i+1,c,c+b-a]);
      });
      if (!bends.length) break;
      const [i,c,d] = bends[random(bends.length)];
      circuit.splice(i,0,c,d);
    }
    const roads = new Set(circuit.map((a,i) => street(a,circuit[(i+1)%circuit.length])));
    const reached = new Set(circuit);
    const loops = n-1 + (k%3);
    for (let i=0;i<loops;i++) {
      const options = [];
      for (const a of reached) {
        for (const b of neighbors[a]) {
          if (roads.has(street(a,b))) continue;
          const path = [a,b];
          while (!reached.has(path.at(-1))) {
            const choices = neighbors[path.at(-1)].filter(v => !path.includes(v));
            if (!choices.length) break;
            path.push(choices[random(choices.length)]);
          }
          if (reached.has(path.at(-1))) options.push(path);
        }
      }
      if (!options.length) break;
      options.sort((a,b) => b.length - a.length);
      const path = options[random(Math.min(options.length, i<3 ? 4 : options.length))];
      path.slice(1).forEach((b,j) => {roads.add(street(path[j],b)); reached.add(b);});
    }
    const offset = random(circuit.length);
    const tour = [...circuit.slice(offset), ...circuit.slice(0,offset)];
    const houses = shuffle(tour.slice(1)).slice(0,stops);
    const board = { rows:n, columns:n, streets:[...roads], depot:tour[0], houses, closed:[], singleUse:true };
    if (k>=56 && k%4!==0) {
      const choices = tour.slice(1).filter(v => !houses.includes(v) && tour.indexOf(v)<tour.indexOf(houses[0]));
      if (!choices.length) continue;
      board.parcels = [[choices[random(choices.length)], houses[0]]];
    }
    if (k>=54 && k%4!==1) {
      board.oneWay = shuffle(tour.map((a,i) => [a,tour[(i+1)%tour.length]])).slice(0,k<70?1:2);
    }
    const length = solve(board).length-1;
    if (length < 4*(n-1)+2*folds-4) continue;
    if (k>=55) {
      const shortcut = shuffle(all.filter(e => !roads.has(e) && endpoints(e).every(v=>reached.has(v))))
        .find(e => solve({...board, streets:[...roads,e]}).length-1 < length);
      if (!shortcut) continue;
      board.streets.push(shortcut);
      board.closed.push(shortcut);
    }
    if ([55,56,80,81].includes(k) && !houses.some(h=> (solve(board,h)?.length ?? 0)>length+1)) continue;
    return board;
  }
  throw Error("Cannot build district " + k);
}
function decorate(m, k) {
  if (k < 16) return m;
  const path = solve(m);
  const steps = path.slice(1).map((v, i) => [path[i], v]);
  const single = steps.filter(
    ([a, b]) => steps.filter(([x, y]) => street(a, b) === street(x, y)).length === 1,
  );
  const parcels = [],
    bridges = [],
    oneWay = [];
  if (k >= 36) {
    const sites = [...new Set(path)].filter((v) => v !== m.depot && !m.houses.includes(v));
    const choices = sites.flatMap((p) =>
      m.houses.filter((h) => path.lastIndexOf(h) > path.indexOf(p)).map((h) => [p, h]),
    );
    if (choices.length) parcels.push(choices[k % choices.length]);
    else
      parcels.push([
        Array.from({ length: m.rows * m.columns }, (_, i) => i).find(
          (v) => v !== m.depot && !m.houses.includes(v),
        ),
        m.houses[0],
      ]);
  }
  if (k >= 61) {
    const [a, b] = single.splice(k % single.length, 1)[0];
    bridges.push(street(a, b));
  }
  if (k < 36 || (k >= 39 && k < 61) || k >= 64) {
    for (let j = 0; j < (k >= 81 ? 3 : 2) && single.length; j++)
      oneWay.push(single.splice((k + j) % single.length, 1)[0]);
  }
  // Preserve the cost of crossing the fixed barriers on these two maps.
  if (k === 56) parcels[0] = [10, 30];
  if (k === 58) parcels[0] = [9, 41];
  const updated = { ...m, parcels, bridges, oneWay };
  // On selected maps direct a shortcut against the old solution, retaining a short detour.
  if (k % 3 === 0 && oneWay.length && k !== 30) {
    const trial = { ...updated, oneWay: [oneWay[0].slice().reverse(), ...oneWay.slice(1)] };
    const alt = solve(trial);
    if (alt && alt.length <= path.length + 2) return trial;
  }
  return updated;
}
const levels = Array.from({length: 100}, (_, i) => {
  const k = i + 1;
  const { shortest: old, ...board } = lessons[k] ?? (k >= 52 ? district(k) : decorate(maps[i], k));
  if (k === 37) board.closed = board.closed.filter(e => e !== '12-18');
  const routes = examples(board);
  if (!routes.length) throw Error('Unsolvable ' + k);
  const revision = createHash('sha256').update(JSON.stringify(board)).digest('hex').slice(0, 16);
  return {
    id: 'solo-' + String(k).padStart(3, '0'),
    ...board,
    revision,
    shortest: routes[0].length - 1,
    examples: routes,
  };
});
validate(levels);
writeFileSync(
  new URL('../src/levels.json', import.meta.url),
  '[\n' + levels.map((m) => JSON.stringify(m)).join(',\n') + '\n]\n',
);
