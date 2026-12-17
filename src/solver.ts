import { street, type Street } from './game.ts';
import { rules, type Roads } from './rules.ts';

// Breadth-first search over position, deliveries, pickups and spent bridges.
// The phone only needs one predecessor. Development builds of the level data
// also collect equal-length alternatives that merge before the depot.
export function* shortestPaths(
  map: Roads,
  position: number,
  flags: number,
  {
    limit = 1,
    firstHouse,
    dead,
    spent,
  }: {
    limit?: number;
    firstHouse?: number;
    dead?: Set<number>;
    spent?: ReadonlySet<Street>;
  } = {},
): Generator<void, number[][]> {
  if (map.singleUse) return yield* trails(map, position, flags, new Set(spent), limit, firstHouse);
  const { n, states, links, advance, complete, all } = rules(map);
  const start = flags * n + position;
  if (dead?.has(start)) return [];
  const queue = new Int32Array(states);
  const parent = new Int32Array(states);
  const depth = limit > 1 ? new Int32Array(states) : null;
  const alternatives = new Map<number, number[]>();
  const paths: number[][] = [];
  queue[0] = start;
  parent[start] = -1;
  let tail = 1;

  function collect(state: number, suffix: number[]) {
    while (state !== start) {
      suffix.push(state % n);
      const more = alternatives.get(state);
      if (more) {
        for (const p of [parent[state] - 1, ...more]) {
          collect(p, suffix.slice());
          if (paths.length >= limit) break;
        }
        return;
      }
      state = parent[state] - 1;
    }
    paths.push([...suffix, position].reverse());
  }

  for (let head = 0; head < tail; head++) {
    if (head && head % 256 === 0) yield;
    const state = queue[head];
    const from = state % n;
    const mask = Math.floor(state / n);
    if (paths.length && depth && depth[state] >= paths[0].length) break;
    if (complete(from, mask)) {
      collect(state, []);
      if (paths.length >= limit) break;
      continue;
    }
    if (paths.length) continue;
    for (const to of links[from]) {
      const updated = advance(from, mask, to);
      if (updated < 0) continue;
      if (firstHouse !== undefined && !(mask & all) && updated & all && to !== firstHouse) continue;
      const next = updated * n + to;
      if (dead?.has(next)) continue;
      if (!parent[next]) {
        // Zero means unseen, so store the predecessor plus one.
        parent[next] = state + 1;
        if (depth) depth[next] = depth[state] + 1;
        queue[tail++] = next;
      } else if (depth && depth[next] === depth[state] + 1) {
        const more = alternatives.get(next) ?? [];
        if (more.length < limit - 1) more.push(state);
        alternatives.set(next, more);
      }
    }
  }
  // A failed search proves every reached state impossible for shorter drafts too.
  if (!paths.length && dead) {
    for (let i = 0; i < tail; i++) {
      if (i && i % 256 === 0) yield;
      dead.add(queue[i]);
    }
  }
  return paths;
}

// A trail cannot merge with another just because their delivery flags match.
// Backtrack over unused undirected edges, retaining only the current branch.
// Sparse campaign layouts bound the search. Yielding never means failure.
function* trails(
  map: Roads,
  start: number,
  initial: number,
  spent: Set<Street>,
  limit: number,
  firstHouse?: number,
): Generator<void, number[][]> {
  const { links, advance, complete, all } = rules(map);
  const path = [start],
    masks = [initial],
    cursor = [0];
  const results: number[][] = [];
  let best = Infinity;
  let work = 0;
  while (path.length) {
    if (++work % 128 === 0) yield;
    const i = path.length - 1;
    const from = path[i],
      flags = masks[i];
    if (complete(from, flags)) {
      if (i < best) {
        best = i;
        results.length = 0;
      }
      if (i === best && results.length < limit) results.push(path.slice());
    } else if (cursor[i] < links[from].length && i < best) {
      const to = links[from][cursor[i]++];
      const next = advance(from, flags, to, spent);
      if (next < 0) continue;
      if (firstHouse !== undefined && !(flags & all) && next & all && to !== firstHouse) continue;
      spent.add(street(from, to));
      path.push(to);
      masks.push(next);
      cursor.push(0);
      continue;
    }
    if (i) spent.delete(street(path[i - 1], from));
    path.pop();
    masks.pop();
    cursor.pop();
  }
  return results;
}
