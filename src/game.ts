/** The board is indexed left-to-right, top-to-bottom. A route always starts at the depot. */
export type Intersection = number;
export type Route = readonly Intersection[];
export const DEPOT = 15;
export const HOUSES = [0, 3, 12] as const;
export const newRoute = (depot = DEPOT): Route => [depot];
export const currentIntersection = (route: Route): Intersection => route[route.length - 1];
export const streetCount = (route: Route): number => route.length - 1;
export const visitedHouses = (route: Route, houses: readonly number[] = HOUSES): Intersection[] =>
  houses.filter((house) => route.includes(house));
export const canSubmit = (route: Route, houses: readonly number[] = HOUSES, depot = DEPOT): boolean =>
  currentIntersection(route) === depot && visitedHouses(route, houses).length === houses.length;
export function extendRoute(
  route: Route,
  next: Intersection,
  closed: Street | readonly Street[] = [],
  map: Network = original,
): Route {
  const current = currentIntersection(route);
  if (![current, next].every((n) => Number.isInteger(n) && n >= 0 && n < map.rows * map.columns))
    return route;
  const edge = street(current, next);
  const blocked = typeof closed === 'string' ? closed === edge : closed.includes(edge);
  return !blocked && map.streets.includes(edge) ? [...route, next] : route;
}
export const undoRoute = (route: Route): Route => (route.length > 1 ? route.slice(0, -1) : route);

export type Street = `${number}-${number}`;
export const street = (a: number, b: number): Street => `${Math.min(a, b)}-${Math.max(a, b)}`;
export const endpoints = (edge: Street) => edge.split('-').map(Number);
export type Network = { rows: number; columns: number; streets: readonly Street[]; depot: number };
export function grid(rows: number, columns: number) {
  return Array.from({ length: rows * columns }, (_, i) => [
    ...(i % columns < columns - 1 ? [street(i, i + 1)] : []),
    ...(i + columns < rows * columns ? [street(i, i + columns)] : []),
  ]).flat();
}
export const streets = grid(4, 4);
export const original: Network = { rows: 4, columns: 4, streets, depot: DEPOT };
export const traveled = (route: Route) => [...new Set(route.slice(1).map((b, i) => street(route[i], b)))];

export function canClose(edge: Street, map: readonly Street[] = streets) {
  if (!map.includes(edge)) return false;
  const reached = new Set([DEPOT]);
  const remaining = map.filter((e) => e !== edge).map(endpoints);
  for (const node of reached) {
    for (const [a, b] of remaining) {
      if (a === node) reached.add(b);
      if (b === node) reached.add(a);
    }
  }
  return HOUSES.every((h) => reached.has(h));
}

export type Scores = readonly [Route, Route];
export function winner([first, second]: Scores) {
  const delta = streetCount(first) - streetCount(second);
  return delta === 0 ? null : delta < 0 ? 1 : 2;
}
export const sourcePlayer = (scores: Scores) => winner(scores) ?? 1;

type Stage = 'solo' | 'complete' | 'play' | 'pass' | 'choose' | 'results';
export type GameState = {
  stage: Stage;
  route: Route;
  first?: Route;
  rounds: Scores[];
  preview?: Street;
  closed?: Street;
};
export const start = (stage: 'solo' | 'play' = 'solo'): GameState => ({
  stage,
  route: newRoute(),
  rounds: [],
});

type Action =
  | 'undo'
  | 'reset'
  | 'submit'
  | 'ready'
  | 'confirm'
  | 'duel'
  | 'solo'
  | { move: number }
  | { select: Street };

export function update(state: GameState, action: Action): GameState {
  const { stage, route, first, rounds, preview, closed } = state;
  if (action === 'solo') return start();
  if (action === 'duel') return start('play');
  if (stage === 'pass' && action === 'ready') return { ...state, stage: 'play' };
  if (stage === 'choose') {
    if (typeof action === 'object' && 'select' in action) {
      const eligible = rounds[0][sourcePlayer(rounds[0]) - 1];
      if (traveled(eligible).includes(action.select)) return { ...state, preview: action.select };
    }
    if (action === 'confirm' && preview && canClose(preview))
      return { ...start('play'), rounds, closed: preview };
    return state;
  }
  if (stage !== 'solo' && stage !== 'play') return state;
  if (typeof action === 'object' && 'move' in action)
    return { ...state, route: extendRoute(route, action.move, closed) };
  if (action === 'undo') return { ...state, route: undoRoute(route) };
  if (action === 'reset') return { ...state, route: newRoute() };
  if (action !== 'submit' || !canSubmit(route)) return state;
  if (stage === 'solo') return { ...state, stage: 'complete' };
  if (!first) return { ...state, first: route, route: newRoute(), stage: 'pass' };
  return {
    stage: closed ? 'results' : 'choose',
    rounds: [...rounds, [first, route]],
    closed,
    route: newRoute(),
  };
}
