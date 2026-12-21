import levels from './levels.json' with { type: 'json' };
import { newRoute, streetCount, undoRoute, type Route } from './game.ts';
import { inspect, rules, type Roads } from './rules.ts';

export type MapData = Roads & { id: string; revision: string; shortest: number; examples: readonly Route[] };
export const campaignKey = 'beat-the-detour.solo.v1';
export const boards: readonly MapData[] = levels as MapData[];

export function score(map: MapData, route: Route) {
  return inspect(map, route)?.complete ? streetCount(route) : null;
}

// A null entry is a completed level whose old score belongs to a different board.
export type Progress = readonly (number | null)[];
type Attempt = { index: number; route: Route };
export type Session = {
  // A test level borrows the UI while the real session stays untouched.
  campaign?: Session;
  parked: readonly Attempt[];
  index: number;
  route: Route;
  best: Progress;
  screen: 'map' | 'list' | 'result' | 'replay' | 'compare';
  bestRoutes: Readonly<Partial<Record<string, Route>>>;
  // Only the current result keeps the displaced record.
  improvement?: { previous: number; route?: Route };
};
export function resume(best: Progress = []): Session {
  const index = Math.min(best.length, boards.length - 1);
  return {
    index,
    parked: [],
    bestRoutes: {},
    best,
    route: newRoute(boards[index].depot),
    screen: best.length === boards.length ? 'list' : 'map',
  };
}
// Keep the most recently played draft in the original v2 field for existing saves.
function attempts(s: Session): readonly Attempt[] {
  if (s.campaign) return attempts(s.campaign);
  return (s.screen === 'map' || s.screen === 'list') && s.route.length > 1
    ? [{ index: s.index, route: s.route }, ...s.parked]
    : s.parked;
}
export function encode(s: Session) {
  if (s.campaign) return encode(s.campaign);
  const completed = s.best.map((best, i) => {
    const { id, revision } = boards[i];
    return { id, revision, best, route: s.bestRoutes[id] };
  });
  const [draft = null, ...parked] = attempts(s).map(({ index, route }) => ({
    id: boards[index].id,
    revision: boards[index].revision,
    route,
  }));
  return JSON.stringify({ version: 2, completed, draft, parked });
}
// These exact updates only opened a street. All old scores and moves remain legal.
const openings: Record<string, string> = {
  '433ddb499ee67db0': 'f35b93d31e2f3f5f',
  d9dcf629e4c49fdd: 'bafcd40231762e2d',
  '6646507ed678815b': 'd86f26611405e3b6',
  f1d10d69c5fc8302: '5d8343eddbcb3110',
};
function compatible(m: MapData, revision: string) {
  return revision === m.revision || openings[revision] === m.revision;
}
// These boards kept their depot. Recheck moves against revised roads and
// house placements, but compare only new submissions.
const oldDrafts: Record<string, string> = {
  'solo-002': '38b8ec4a18b2d1b2',
  'solo-003': 'ff7b772ba0d48b13',
  'solo-004': '7093c00c0ed23784',
  'solo-005': '1ecc9257d1cbfca8',
  'solo-006': '1c55b4412e61cd97',
  'solo-007': '271d76ea2720d051',
  'solo-008': '0fde666410e172e1',
  'solo-009': '7cde1e7050ca6568',
  'solo-010': '7631c7799dd4b176',
  'solo-016': 'b9bc8b527f87609c',
  'solo-036': '2f291204f62d007c',
  'solo-048': '9a20db6711271450',
};
const validBest = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
export function decode(raw: string | null): Session {
  const data = JSON.parse(raw ?? '[]');
  if (Array.isArray(data)) {
    if (data.length > boards.length || !data.every(validBest)) throw Error('Invalid legacy save');
    // Only these layouts still match the unversioned campaign.
    return resume(data.map((v, i) => (i === 0 || (i >= 10 && i < 15) ? v : null)));
  }
  if (data?.version !== 2 || !Array.isArray(data.completed) || data.completed.length > boards.length)
    throw Error('Invalid progress');
  const bestRoutes: Record<string, Route> = {};
  const best: Progress = data.completed.map(
    (entry: { id: string; revision: string; best: unknown; route?: unknown }, i: number) => {
      const m = boards[i];
      if (entry.id !== m.id) throw Error('Unknown level');
      if (!compatible(m, entry.revision) || !validBest(entry.best) || entry.best < m.shortest) return null;
      const route = entry.route;
      if (
        entry.revision === m.revision &&
        Array.isArray(route) &&
        route.length === entry.best + 1 &&
        route.every(Number.isSafeInteger) &&
        score(m, route) === entry.best
      )
        bestRoutes[m.id] = route;
      return entry.best;
    },
  );
  const saved: Attempt[] = [];
  for (const d of [data.draft, ...(Array.isArray(data.parked) ? data.parked : [])]) {
    const index = boards.findIndex((m) => m.id === d?.id);
    if (index < 0 || index > best.length || saved.some((a) => a.index === index)) continue;
    const m = boards[index];
    if (
      (compatible(m, d.revision) || (typeof d.revision === 'string' && oldDrafts[m.id] === d.revision)) &&
      Array.isArray(d.route) &&
      d.route.length > 1 &&
      inspect(m, d.route)
    )
      saved.push({ index, route: d.route });
  }
  const [active, ...parked] = saved;
  return active ? { ...active, best, bestRoutes, parked, screen: 'map' } : { ...resume(best), bestRoutes };
}
export function continueIndex(s: Session) {
  return attempts(s)[0]?.index ?? s.best.length;
}
export function hasAttempt(s: Session, index: number) {
  return attempts(s).some((a) => a.index === index);
}
export type Action =
  | 'list'
  | 'back'
  | 'continue'
  | 'undo'
  | 'reset'
  | 'submit'
  | 'next'
  | 'replay'
  | 'compare'
  | 'show'
  | 'exit'
  | { move: number }
  | { open: number };
export function canOpen(index: number, best: Progress, dev: boolean) {
  return Number.isInteger(index) && !!boards[index] && (dev || index <= best.length);
}
export function play(s: Session, a: Action, dev = false): Session {
  const { index, best, route, screen } = s;
  const map = boards[index];
  if (a === 'compare' && screen === 'result' && s.improvement?.route) return { ...s, screen: 'compare' };
  if (screen === 'replay' || screen === 'compare') return a === 'exit' ? { ...s, screen: 'result' } : s;
  if (a === 'show' && screen === 'result') return { ...s, screen: 'replay' };
  if (a === 'list')
    return screen === 'result'
      ? { ...s, improvement: undefined, route: newRoute(map.depot), screen: 'list' }
      : { ...s, screen: 'list' };
  if (a === 'back') return { ...s, screen: 'map' };
  if (a === 'continue') return play(s, { open: continueIndex(s) });
  if (typeof a === 'object' && 'open' in a) {
    if (!canOpen(a.open, best, dev)) return s;
    if (a.open > best.length) {
      return {
        campaign: s.campaign ?? s,
        bestRoutes: s.bestRoutes,
        best,
        parked: [],
        index: a.open,
        route: newRoute(boards[a.open].depot),
        screen: 'map',
      };
    }
    if (s.campaign) return play(s.campaign, a);
    const drafts = attempts(s);
    const selected = drafts.find((d) => d.index === a.open);
    const { improvement, ...progress } = s;
    return {
      ...progress,
      index: a.open,
      screen: 'map',
      route: selected?.route ?? newRoute(boards[a.open].depot),
      parked: drafts.filter((d) => d.index !== a.open),
    };
  }
  if (screen === 'result' && (a === 'next' || a === 'replay'))
    return play(s, { open: index + (a === 'next' ? 1 : 0) }, dev);
  if (screen !== 'map') return s;
  if (typeof a === 'object') {
    const { flags, spent } = inspect(map, route)!;
    if (rules(map).advance(route[route.length - 1], flags, a.move, spent) < 0) return s;
    return { ...s, route: [...route, a.move] };
  }
  if (a === 'undo') return { ...s, route: undoRoute(route) };
  if (a === 'reset') return { ...s, route: newRoute(map.depot) };
  if (a === 'submit') {
    const count = score(map, route);
    if (count === null) return s;
    if (s.campaign) return { ...s, screen: 'result' };
    const previous = best[index];
    if (previous != null && count >= previous) return { ...s, screen: 'result' };
    const updated = best.slice();
    updated[index] = count;
    return {
      ...s,
      screen: 'result',
      best: updated,
      bestRoutes: { ...s.bestRoutes, [map.id]: route },
      improvement: previous == null ? undefined : { previous, route: s.bestRoutes[map.id] },
    };
  }
  return s;
}
