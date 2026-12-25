import { boards, score, type MapData } from './solo.ts';
import { catalog } from './daily.ts';
import { newRoute, undoRoute, streetCount, type Route } from './game.ts';
import { rejection } from './rules.ts';

export type RushDuration = 1 | 3 | 5;
export type RushPace = 'steady' | 'fast' | 'sprint';
export type RushSettings = { duration: RushDuration; pace: RushPace };
export type RushPhase = 'countdown' | 'playing' | 'ack' | 'done';
export type RushState = {
  settings: RushSettings;
  order: string[];
  index: number;
  route: Route;
  phase: RushPhase;
  endReason?: 'time' | 'pool';
  countdownUntil: number;
  runDeadline: number;
  mapDeadline?: number;
  ackUntil?: number;
  points: number;
  solved: number;
  perfect: number;
  skipped: number;
  feedback: string;
};
export type RushAction = 'tick' | 'skip' | 'undo' | 'reset' | 'submit' | { move: number };
export const rushKey = 'beat-the-detour.rush-best.v1';
export const defaultRushSettings: RushSettings = { duration: 3, pace: 'steady' };
export const countdownMs = 3000;
export const acknowledgementMs = 850;
export const paceSeconds: Record<RushPace, number | undefined> = { steady: undefined, fast: 45, sprint: 25 };

// Each tier shuffles independently. The opening tier contains only small,
// familiar routes; compact special-road maps appear only later in a run.
const tiers = [
  ['solo-002', 'solo-003', 'solo-005', 'solo-008', 'solo-004', 'solo-006', 'daily-01', 'daily-08'],
  ['solo-007', 'solo-009', 'solo-010', 'daily-02', 'daily-03', 'solo-016', 'daily-15', 'daily-18'],
  ['solo-036', 'solo-048', 'solo-051', 'daily-04', 'daily-05', 'daily-06', 'daily-10', 'daily-13'],
] as const;
export const rushPool = tiers.flat();
const maps = new Map<string, MapData>([...boards, ...catalog].map((map) => [map.id, map]));
export function rushBoard(state: RushState): MapData { return maps.get(state.order[state.index])!; }
export function rushBoardById(id: string): MapData | undefined { return maps.get(id); }
export function rushOrder(seed: number) {
  let n = seed >>> 0;
  function random() { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; }
  return tiers.flatMap((tier) => {
    const group: string[] = [...tier];
    for (let i = group.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [group[i], group[j]] = [group[j], group[i]];
    }
    return group;
  });
}
export function rushBestKey(settings: RushSettings) { return `${settings.duration}:${settings.pace}`; }
export type RushBests = Record<string, number>;
export function readRushBests(raw: string | null): RushBests {
  try {
    const value: unknown = JSON.parse(raw ?? '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([key, score]) =>
      /^[135]:(steady|fast|sprint)$/.test(key) && Number.isSafeInteger(score) && (score as number) >= 0,
    ));
  } catch { return {}; }
}
export function saveRushBest(bests: RushBests, state: RushState): RushBests {
  if (state.phase !== 'done') return bests;
  const key = rushBestKey(state.settings);
  return { ...bests, [key]: Math.max(bests[key] ?? 0, state.points) };
}
export function createRush(settings: RushSettings, now: number, seed = now, order = rushOrder(seed)): RushState {
  if (![1, 3, 5].includes(settings.duration) || !(settings.pace in paceSeconds) ||
      !Number.isFinite(now) || !order.length || new Set(order).size !== order.length ||
      order.some((id) => !maps.has(id))) throw Error('Invalid Rush setup');
  const countdownUntil = now + countdownMs;
  return {
    settings, order: [...order], index: 0, route: newRoute(maps.get(order[0])!.depot), phase: 'countdown',
    countdownUntil, runDeadline: countdownUntil + settings.duration * 60000,
    points: 0, solved: 0, perfect: 0, skipped: 0, feedback: '',
  };
}
function nextMap(state: RushState, startedAt: number, skipped: boolean): RushState {
  const index = state.index + 1;
  const count = state.skipped + Number(skipped);
  if (index >= state.order.length) return { ...state, phase: 'done', endReason: 'pool', skipped: count, feedback: '' };
  return {
    ...state, index, route: newRoute(maps.get(state.order[index])!.depot),
    phase: 'playing', mapDeadline: paceSeconds[state.settings.pace]
      ? startedAt + paceSeconds[state.settings.pace]! * 1000 : undefined,
    ackUntil: undefined, skipped: count, feedback: '',
  };
}
export function reconcileRush(state: RushState, now: number): RushState {
  if (state.phase === 'done' || now < state.countdownUntil) return state;
  const runExpired = now >= state.runDeadline;
  // Process events in deadline order, including every map that expired while
  // suspended. At the exact run deadline, the run ends before a new map opens.
  const cutoff = runExpired ? state.runDeadline - 1 : now;
  let result = state;
  if (result.phase === 'countdown') result = {
    ...result, phase: 'playing', mapDeadline: paceSeconds[result.settings.pace]
      ? result.countdownUntil + paceSeconds[result.settings.pace]! * 1000 : undefined,
  };
  // Catch up every expired map after a suspended tab or backgrounded app.
  while (result.phase !== 'done') {
    if (result.phase === 'ack' && result.ackUntil !== undefined && cutoff >= result.ackUntil) {
      result = nextMap(result, result.ackUntil, false);
    } else if (result.phase === 'playing' && result.mapDeadline !== undefined && cutoff >= result.mapDeadline) {
      result = nextMap(result, result.mapDeadline, true);
    } else break;
  }
  return runExpired && result.phase !== 'done'
    ? { ...result, phase: 'done', endReason: 'time', skipped: result.skipped + Number(result.phase === 'playing'), feedback: '' }
    : result;
}
export function advanceRush(state: RushState, action: RushAction, now: number): RushState {
  const current = reconcileRush(state, now);
  // An input from an expired board must never leak onto the next board.
  if (action !== 'tick' && (current.index !== state.index || current.phase !== state.phase)) return current;
  if (current.phase !== 'playing' || action === 'tick') return current;
  const map = rushBoard(current);
  if (action === 'skip') return nextMap(current, now, true);
  if (action === 'undo') return { ...current, route: undoRoute(current.route), feedback: '' };
  if (action === 'reset') return { ...current, route: newRoute(map.depot), feedback: '' };
  if (typeof action === 'object') {
    const feedback = rejection(map, current.route, action.move);
    return feedback ? { ...current, feedback } : { ...current, route: [...current.route, action.move], feedback: '' };
  }
  const count = score(map, current.route);
  if (count === null) return { ...current, feedback: 'Visit every house and return to ◆ before submitting.' };
  const perfect = count === map.shortest;
  return {
    ...current, phase: 'ack', ackUntil: now + acknowledgementMs,
    mapDeadline: undefined,
    points: current.points + 1 + Number(perfect), solved: current.solved + 1,
    perfect: current.perfect + Number(perfect), feedback: perfect ? 'Perfect route! +2 points' : 'Delivered! +1 point',
  };
}
export function rushRemaining(deadline: number, now: number) { return Math.max(0, Math.ceil((deadline - now) / 1000)); }
