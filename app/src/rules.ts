import { endpoints, street, type Network, type Route, type Street } from './game.ts';

export type Roads = Network & {
  singleUse?: boolean;
  houses: readonly number[];
  closed: readonly Street[];
  oneWay?: readonly (readonly number[])[];
  parcels?: readonly (readonly number[])[];
  bridges?: readonly Street[];
};

// The low bits record deliveries, followed by pickups and consumed bridges.
// A transition depends only on these flags and the current intersection.
export function compile(map: Roads) {
  const { houses, depot, rows, columns, parcels = [], bridges = [], oneWay = [] } = map;
  const n = rows * columns;
  const links = Array.from({ length: n }, () => [] as number[]);
  const delivery = new Int32Array(n),
    pickup = new Int32Array(n),
    requires = new Int32Array(n);
  const bridge = new Int32Array(n * n);
  houses.forEach((h, i) => (delivery[h] = 1 << i));
  parcels.forEach(([p, h], i) => (pickup[p] = requires[h] = 1 << (houses.length + i)));
  bridges.forEach((edge, i) => {
    const [a, b] = endpoints(edge);
    bridge[a * n + b] = bridge[b * n + a] = 1 << (houses.length + parcels.length + i);
  });
  for (const edge of map.streets) {
    if (map.closed.includes(edge)) continue;
    const [a, b] = endpoints(edge);
    if (!oneWay.some(([x, y]) => x === b && y === a)) links[a].push(b);
    if (!oneWay.some(([x, y]) => x === a && y === b)) links[b].push(a);
  }
  const all = (1 << houses.length) - 1;
  function advance(from: number, flags: number, to: number, spent?: ReadonlySet<Street>) {
    if (!links[from]?.includes(to)) return -1;
    if (map.singleUse && spent?.has(street(from, to))) return -1;
    const crossing = bridge[from * n + to];
    if (crossing & flags) return -1;
    return flags | crossing | pickup[to] | (!requires[to] || flags & requires[to] ? delivery[to] : 0);
  }
  function complete(position: number, flags: number) {
    return position === depot && (flags & all) === all;
  }
  return {
    links,
    advance,
    complete,
    n,
    all,
    states: n * (1 << (houses.length + parcels.length + bridges.length)),
  };
}
const cache = new WeakMap<Roads, ReturnType<typeof compile>>();
export function rules(map: Roads) {
  let r = cache.get(map);
  if (!r) {
    r = compile(map);
    cache.set(map, r);
  }
  return r;
}
export function inspect(map: Roads, route: Route) {
  if (route[0] !== map.depot) return null;
  const r = rules(map);
  const spent = new Set<Street>();
  let flags = 0;
  for (let i = 1; i < route.length; i++) {
    flags = r.advance(route[i - 1], flags, route[i], spent);
    if (map.singleUse) spent.add(street(route[i - 1], route[i]));
    if (flags < 0) return null;
  }
  const delivered = map.houses.filter((_, i) => flags & (1 << i));
  const picked = (map.parcels ?? []).filter((_, i) => flags & (1 << (map.houses.length + i))).map(([p]) => p);
  const used = (map.bridges ?? []).filter(
    (_, i) => flags & (1 << (map.houses.length + (map.parcels?.length ?? 0) + i)),
  );
  return { flags, spent, delivered, picked, used, complete: r.complete(route[route.length - 1], flags) };
}
export function rejection(map: Roads, route: Route, next: number) {
  const from = route[route.length - 1],
    edge = street(from, next);
  const state = inspect(map, route)!;
  if (rules(map).advance(from, state.flags, next, state.spent) !== -1) return '';
  if (state.spent.has(edge)) return 'You already used this street.';
  if (state.used.includes(edge)) return 'This bridge is spent. Undo the crossing to reopen it.';
  if (map.oneWay?.some(([a, b]) => a === next && b === from)) return 'One way. Follow the arrow.';
  if (map.closed.includes(edge)) return 'Street closed. Go around the stripes.';
  if (
    map.singleUse &&
    Math.abs((from % map.columns) - (next % map.columns)) +
      Math.abs(Math.floor(from / map.columns) - Math.floor(next / map.columns)) ===
      1
  )
    return 'There is no street here. Follow a road between dots.';
  return 'Tap the next dot. Move up, down, left or right.';
}
