import { grid, street, endpoints } from '../src/game.ts';
import { shortestPaths } from '../src/solver.ts';
import { inspect } from '../src/rules.ts';

export function examples(map, limit = 3, firstHouse) {
  const search = shortestPaths(map, map.depot, 0, { limit, firstHouse });
  let step = search.next();
  while (!step.done) step = search.next();
  return step.value;
}
export function solve(map, firstHouse) {
  return examples(map, 1, firstHouse)[0] ?? null;
}

export function canonical(m) {
  const variants = [];
  for (const flip of [false, true])
    for (const reverseX of [false, true])
      for (const reverseY of [false, true]) {
        const transform = (i) => {
          const x = reverseX ? m.columns - 1 - (i % m.columns) : i % m.columns;
          const y = reverseY ? m.rows - 1 - Math.floor(i / m.columns) : Math.floor(i / m.columns);
          return flip ? x * m.rows + y : y * m.columns + x;
        };
        const edges = (list) => list.map((e) => street(...endpoints(e).map(transform))).sort();
        variants.push(
          JSON.stringify([
            flip ? m.columns : m.rows,
            flip ? m.rows : m.columns,
            transform(m.depot),
            m.houses.map(transform).sort(),
            edges(m.streets),
            edges(m.closed), !!m.singleUse,
            edges(m.bridges ?? []),
            ...[m.oneWay ?? [], m.parcels ?? []].map((pairs) =>
              pairs.map((pair) => pair.map(transform)).sort(),
            ),
          ]),
        );
      }
  return variants.sort()[0];
}
export function validate(levels) {
  const seen = new Set();
  return levels.map((m, i) => {
    const check = (ok, msg) => {
      if (!ok) throw Error('Level ' + (i + 1) + ' ' + msg);
    };
    check(m.id === 'solo-' + String(i + 1).padStart(3, '0'), 'invalid id');
    check(
      [m.rows, m.columns].every((n) => Number.isInteger(n) && n >= 4 && n <= 8),
      'dimensions',
    );
    check(!!m.singleUse === (i >= 50), 'street reuse rule');
    const nodes = [m.depot, ...m.houses];
    check(
      nodes.length >= 2 &&
        nodes.length <= 11 &&
        new Set(nodes).size === nodes.length &&
        nodes.every((n) => Number.isInteger(n) && n >= 0 && n < m.rows * m.columns),
      'placements',
    );
    const legal = grid(m.rows, m.columns);
    for (const [list, allowed] of [
      [m.streets, legal],
      [m.closed, m.streets],
    ])
      check(new Set(list).size === list.length && list.every((e) => allowed.includes(e)), 'streets');
    const { oneWay = [], bridges = [], parcels = [] } = m;
    check(bridges.length <= 2 && parcels.length <= 2, 'excessive rule count');
    check(
      oneWay.every((pair) => pair.length === 2 && pair.every(Number.isInteger)),
      'direction',
    );
    const special = [...bridges, ...oneWay.map(([a, b]) => street(a, b))];
    check(
      new Set(special).size === special.length &&
        special.every((e) => m.streets.includes(e) && !m.closed.includes(e)),
      'special streets',
    );
    check(
      parcels.every(
        ([p, h, ...rest]) =>
          !rest.length &&
          Number.isInteger(p) &&
          p >= 0 &&
          p < m.rows * m.columns &&
          !nodes.includes(p) &&
          m.houses.includes(h),
      ) && new Set(parcels.flat()).size === parcels.length * 2,
      'parcels',
    );
    const key = canonical(m);
    check(!seen.has(key), 'duplicate');
    seen.add(key);
    const computed = examples(m);
    const path = computed[0];
    check(path && path.length - 1 === m.shortest, 'unsolvable or incorrect minimum');
    check(
      m.examples?.length === computed.length &&
        new Set(m.examples.map((p) => JSON.stringify(p))).size === computed.length,
      'missing or duplicate examples',
    );
    for (const route of m.examples)
      check(route.length === m.shortest + 1 && inspect(m, route)?.complete, 'invalid replay');
    return path;
  });
}
