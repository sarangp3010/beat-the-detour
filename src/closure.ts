import { street, type Street } from './game.ts';
import type { Roads } from './rules.ts';

// The barricade replaces any direction or bridge sign on that street.
export function withClosure<T extends Roads>(map: T, edge: Street) {
  return {
    ...map,
    closed: [...map.closed, edge],
    oneWay: map.oneWay?.filter(([a, b]) => street(a, b) !== edge),
    bridges: map.bridges?.filter((b) => b !== edge),
  };
}
