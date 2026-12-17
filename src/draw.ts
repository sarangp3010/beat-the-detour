import { currentIntersection, type Route } from './game.ts';
import { rejection, type Roads } from './rules.ts';

export type TraceResult = { moves: number[]; feedback: string };
const directionHelp = 'Move straight between dots. Start again at the ring.';

// Coordinates are measured in street lengths from the starting endpoint.
// Keep a synchronous prefix because one native event can cross several streets
// before React renders the first move.
export function startStroke(map: Roads, initial: Route) {
  let route = initial;
  let x = 0,
    y = 0,
    stopped = false;
  function stop() {
    stopped = true;
  }
  function trace(dx: number, dy: number, fingers = 1): TraceResult {
    const moves: number[] = [];
    if (fingers !== 1 || !Number.isFinite(dx) || !Number.isFinite(dy)) stop();
    let feedback = '';
    while (!stopped) {
      const a = dx - x,
        b = dy - y;
      const horizontal = Math.abs(a) > Math.abs(b);
      // Reject diagonal cuts before snapping to a nearby intersection.
      if (Math.min(Math.abs(a), Math.abs(b)) > 0.39) {
        feedback = directionHelp;
        stop();
        break;
      }
      if (Math.max(Math.abs(a), Math.abs(b)) < 0.72) break;
      const from = currentIntersection(route);
      const sx = horizontal ? Math.sign(a) : 0,
        sy = horizontal ? 0 : Math.sign(b);
      const column = (from % map.columns) + sx;
      const next = from + sx + sy * map.columns;
      feedback =
        column < 0 || column >= map.columns || next < 0 || next >= map.rows * map.columns
          ? directionHelp
          : rejection(map, route, next);
      if (feedback) {
        stop();
        break;
      }
      moves.push(next);
      route = [...route, next];
      x += sx;
      y += sy;
    }
    return { moves, feedback };
  }
  return { trace, stop };
}
