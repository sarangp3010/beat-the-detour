import data from './daily.json' with { type: 'json' };
import initialCalendar from './daily-calendar.v1.json' with { type: 'json' };
import { newRoute, undoRoute, traveled, streetCount, type Street, type Route } from './game.ts';
import { inspect, rejection } from './rules.ts';
import { score, type MapData } from './solo.ts';
import { withClosure } from './closure.ts';

export const dailyKey = 'beat-the-detour.daily.v1';
export const calendarKey = 'beat-the-detour.daily-calendar.v1';
export const calendarUrl = 'https://sarangp3010.github.io/beat-the-detour/daily-calendar.v1.json';
export const firstDailyDate = '2026-12-13';
export type DailyMap = MapData & { options: Partial<Record<Street, Pick<MapData, 'shortest' | 'examples'>>> };
export const catalog: readonly DailyMap[] = data as DailyMap[];
export const rotation: readonly DailyMap[] = catalog.slice(0, 14);
export type CalendarEntry = { date: string; boardId: string; revision: string };
export type DailyCalendar = { version: 1; timezone: 'UTC'; publishedThrough: string; assignments: CalendarEntry[] };
export const bundledCalendar = initialCalendar as DailyCalendar;
let currentCalendar: DailyCalendar = bundledCalendar;
export function utcDate(now = new Date()) { return now.toISOString().slice(0, 10); }
// Keep the old export name for callers while giving it the new UTC meaning.
export const localDate = utcDate;
export function validDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(date + 'T00:00:00Z')) &&
    utcDate(new Date(date + 'T00:00:00Z')) === date;
}
function nextDate(date: string) {
  return utcDate(new Date(Date.parse(date + 'T00:00:00Z') + 86400000));
}
export function findDailyBoard(id: string, revision: string) {
  return catalog.find((board) => board.id === id && board.revision === revision);
}
export function validateCalendar(raw: unknown, baseline: DailyCalendar = currentCalendar): DailyCalendar {
  const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!value || typeof value !== 'object') throw Error('Invalid Daily calendar');
  const c = value as DailyCalendar;
  if (c.version !== 1 || c.timezone !== 'UTC' || !Array.isArray(c.assignments) ||
      !validDate(c.publishedThrough) || c.publishedThrough < bundledCalendar.publishedThrough ||
      c.assignments.length < baseline.assignments.length) throw Error('Invalid Daily calendar');
  const seen = new Set<string>();
  let expected = firstDailyDate;
  for (const entry of c.assignments) {
    if (!entry || !validDate(entry.date) || entry.date !== expected || seen.has(entry.date) ||
        !findDailyBoard(entry.boardId, entry.revision)) throw Error('Invalid Daily assignment');
    seen.add(entry.date);
    expected = nextDate(entry.date);
  }
  if (!seen.has(c.publishedThrough)) throw Error('Missing published Daily dates');
  for (const entry of baseline.assignments) {
    const other = c.assignments.find((item) => item.date === entry.date);
    if (!other || other.boardId !== entry.boardId || other.revision !== entry.revision)
      throw Error('Published Daily assignment changed');
  }
  return c;
}
export function activateCalendar(raw: unknown) {
  currentCalendar = validateCalendar(raw);
  return currentCalendar;
}
export function activeCalendar() { return currentCalendar; }
export function scheduledEntry(date: string) {
  if (!validDate(date)) throw Error('Invalid date');
  return currentCalendar.assignments.find((entry) => entry.date === date);
}
export function dailySource(date: string): 'scheduled' | 'offline rotation' {
  return scheduledEntry(date) ? 'scheduled' : 'offline rotation';
}
export function boardOn(date: string) {
  if (!validDate(date) || date < firstDailyDate) throw Error('Invalid Daily date');
  const entry = scheduledEntry(date);
  if (entry) return findDailyBoard(entry.boardId, entry.revision)!;
  const day = (Date.parse(date + 'T00:00:00Z') - Date.parse(firstDailyDate + 'T00:00:00Z')) / 86400000;
  return rotation[day % rotation.length];
}
export function monthDates(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month) || !validDate(month + '-01')) throw Error('Invalid month');
  const first = new Date(month + '-01T00:00:00Z');
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return [...Array<null>(first.getUTCDay()).fill(null),
    ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
}
export function shiftMonth(month: string, amount: number) {
  if (!Number.isInteger(amount) || !validDate(month + '-01')) throw Error('Invalid month');
  const first = new Date(month + '-01T00:00:00Z');
  return utcDate(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + amount, 1))).slice(0, 7);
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
  revision: string;
  phase: 'first' | 'break' | 'second' | 'done' | 'finished';
  route: Route;
  first?: Route;
  closure?: Street;
  scores: number[];
};
export type Archive = Record<string, DailySession>;
export function canOpenDailyDate(date: string, now = new Date()) {
  return validDate(date) && date >= firstDailyDate && date <= utcDate(now);
}
export function begin(date: string, now = new Date()): DailySession {
  if (!canOpenDailyDate(date, now)) throw Error('Daily board is not available yet');
  const map = boardOn(date);
  return { date, id: map.id, revision: map.revision, phase: 'first', route: newRoute(map.depot), scores: [] };
}
export function roundMap(s: DailySession, round: 1 | 2) {
  const base = findDailyBoard(s.id, s.revision);
  if (!base) throw Error('Unknown Daily board revision');
  if (round === 1) return base;
  if (!s.closure) throw Error('Missing detour');
  return rematch(base, s.closure);
}
export type DailyAction = 'submit' | 'detour' | 'reset' | 'undo' | 'finish' | { move: number };
export function advanceDaily(s: DailySession, a: DailyAction): DailySession {
  const base = roundMap(s, 1) as DailyMap;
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
    if (!validDate(date) || date < firstDailyDate || s.date !== date ||
        !Array.isArray(s.scores) || !Array.isArray(s.route))
      throw Error('Invalid daily save');
    // Existing saves predate revisions. Their board ID identifies one of the
    // original 14 maps, even if the new calendar now assigns a different map.
    if (!s.revision && rotation.some((board) => board.id === s.id))
      s.revision = rotation.find((board) => board.id === s.id)!.revision;
    const m = findDailyBoard(s.id, s.revision);
    if (!m) throw Error('Unknown Daily board revision');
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
