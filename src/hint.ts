import { shortestPaths } from './solver.ts';
import { street, type Street, type Route } from './game.ts';
import { rules, type Roads } from './rules.ts';

export type Hint = { next: number } | { undo: number } | { complete: true };

export function* findHint(map: Roads, route: Route, onBlocked?: () => void): Generator<void, Hint> {
  const r = rules(map);
  const flags = [0];
  const spent = map.singleUse ? new Set<Street>() : undefined;
  for (let i = 1; i < route.length; i++) {
    if (i % 256 === 0) yield;
    flags.push(r.advance(route[i - 1], flags[i - 1], route[i], spent));
    spent?.add(street(route[i - 1], route[i]));
  }
  const dead = new Set<number>();
  for (let i = route.length - 1; i >= 0; i--) {
    if (i % 256 === 0 && i < route.length - 1) yield;
    if (spent && i < route.length - 1) spent.delete(street(route[i], route[i + 1]));
    const [path] = yield* shortestPaths(map, route[i], flags[i], { dead, spent });
    if (!path) {
      if (i === route.length - 1) onBlocked?.();
      continue;
    }
    const undo = route.length - 1 - i;
    if (undo) return { undo };
    return path.length > 1 ? { next: path[1] } : { complete: true };
  }
  throw Error('Campaign board has no solution from the depot');
}
