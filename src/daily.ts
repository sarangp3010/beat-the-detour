import data from './daily.json' with { type: 'json' };
import { newRoute, undoRoute, traveled, streetCount, type Street, type Route } from './game.ts';
import { inspect, rejection } from './rules.ts';
import { score, type MapData } from './solo.ts';
import { withClosure } from './closure.ts';

export const dailyKey = 'beat-the-detour.daily.v1';
type DailyMap = MapData & { options: Partial<Record<Street, Pick<MapData, 'shortest' | 'examples'>>> };
export const rotation: readonly DailyMap[] = data as DailyMap[];
export function localDate(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}
// Count calendar days, not elapsed hours across DST boundaries.
export function boardOn(date: string) {
  const day = (Date.parse(date + 'T00:00:00Z') - Date.UTC(2026, 11, 13)) / 86400000;
  return rotation[((day % rotation.length) + rotation.length) % rotation.length];
}
export function choose(map: DailyMap, route: Route) {
  const used = new Set(traveled(route));
  let selected: Street | undefined;
  // Grid order breaks ties independently of the direction and order of the player's taps.
  for (const edge of map.streets) {
    const candidate = map.options[edge];
    if (used.has(edge) && candidate && (!selected || candidate.shortest > map.options[selected]!.shortest))
      selected = edge;
  }
  return selected;
}
export function rematch(map: DailyMap, edge: Street): MapData {
  const option = map.options[edge];
  if (!option) throw Error('Unsolvable detour');
  return { ...withClosure(map, edge), ...option };
}
export type DailySession = {
  date: string;
  id: string;
  phase: 'first' | 'break' | 'second' | 'done' | 'finished';
  route: Route;
  first?: Route;
  closure?: Street;
  scores: number[];
};
export type Archive = Record<string, DailySession>;
export function begin(date: string): DailySession {
  const map = boardOn(date);
  return { date, id: map.id, phase: 'first', route: newRoute(map.depot), scores: [] };
}
export function roundMap(s: DailySession, round: 1 | 2) {
  const base = boardOn(s.date);
  if (round === 1) return base;
  if (!s.closure) throw Error('Missing detour');
  return rematch(base, s.closure);
}
export type DailyAction = 'submit' | 'detour' | 'reset' | 'undo' | 'finish' | { move: number };
export function advanceDaily(s: DailySession, a: DailyAction): DailySession {
  const base = boardOn(s.date);
  if (s.phase === 'break') {
    const closure = choose(base, s.route);
    if (!closure && a === 'finish') return { ...s, phase: 'finished' };
    if (closure && a === 'detour')
      return { ...s, first: s.route, closure, phase: 'second', route: newRoute(base.depot) };
    return s;
  }
  if (s.phase !== 'first' && s.phase !== 'second') return s;
  const map = roundMap(s, s.phase === 'first' ? 1 : 2);
  if (typeof a === 'object')
    return rejection(map, s.route, a.move) ? s : { ...s, route: [...s.route, a.move] };
  if (a === 'reset') return { ...s, route: newRoute(map.depot) };
  if (a === 'undo') return { ...s, route: undoRoute(s.route) };
  if (a === 'submit' && inspect(map, s.route)?.complete)
    return {
      ...s,
      scores: [...s.scores, streetCount(s.route)],
      phase: s.phase === 'first' ? 'break' : 'done',
    };
  return s;
}
export function unfinished(s: DailySession) {
  return s.phase !== 'done' && s.phase !== 'finished';
}
export function updateArchive(archive: Archive, session: DailySession): Archive {
  return { ...archive, [session.date]: session };
}
export function readDaily(raw: string | null): Archive {
  const saved = JSON.parse(raw ?? '{}') as Archive;
  for (const [date, s] of Object.entries(saved)) {
    const m = boardOn(date);
    if (!m || s.date !== date || m.id !== s.id || !Array.isArray(s.scores) || !Array.isArray(s.route))
      throw Error('Invalid daily save');
    const second = s.phase === 'second' || s.phase === 'done';
    const expected: number[] = [];
    if (second) {
      if (
        !s.first ||
        !s.closure ||
        !m.options[s.closure] ||
        !traveled(s.first).includes(s.closure) ||
        score(m, s.first) === null
      )
        throw Error('Invalid first round');
      expected.push(streetCount(s.first));
    }
    const progress = inspect(roundMap(s, second ? 2 : 1), s.route);
    if (!progress) throw Error('Invalid route');
    if (s.phase === 'break' || s.phase === 'done' || s.phase === 'finished') {
      if (!progress.complete) throw Error('Incomplete submission');
      expected.push(streetCount(s.route));
    } else if (s.phase !== 'first' && s.phase !== 'second') throw Error('Invalid round');
    if (expected.length !== s.scores.length || expected.some((n, i) => n !== s.scores[i]))
      throw Error('Invalid scores');
  }
  return saved;
}
