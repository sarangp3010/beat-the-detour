import { streetCount, undoRoute, type Route } from './game.ts';
import { inspect, rejection, type Roads } from './rules.ts';

// A practice branch deliberately has no campaign session or storage key.
export type Practice = {
  map: Roads;
  prefix: Route;
  route: Route;
  total?: number;
};
export type PracticeAction = 'undo' | 'reset' | 'submit' | { move: number };

export function branch(map: Roads, replay: Route, step: number): Practice {
  const prefix = replay.slice(0, step + 1);
  if (prefix.length !== step + 1 || !inspect(map, prefix)) throw Error('Invalid replay prefix');
  return { map, prefix, route: prefix };
}

export function practiceMove(state: Practice, action: PracticeAction): Practice {
  const { map, prefix, route } = state;
  if (state.total !== undefined) return state;
  if (action === 'submit')
    return inspect(map, route)?.complete ? { ...state, total: streetCount(route) } : state;
  if (action === 'reset') return { ...state, route: prefix };
  if (action === 'undo') return route.length > prefix.length ? { ...state, route: undoRoute(route) } : state;
  return rejection(map, route, action.move) ? state : { ...state, route: [...route, action.move] };
}
