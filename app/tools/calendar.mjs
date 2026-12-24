import { writeFileSync } from 'node:fs';
import daily from '../src/daily.json' with { type: 'json' };

const first = Date.UTC(2026, 11, 13);
const publishedThrough = '2026-12-23';
const assignments = Array.from({ length: 61 }, (_, index) => {
  const date = new Date(first + index * 86400000).toISOString().slice(0, 10);
  const board = index < 11 ? daily[index % 14] : daily[14 + index - 11];
  return { date, boardId: board.id, revision: board.revision };
});
const calendar = { version: 1, timezone: 'UTC', publishedThrough, assignments };
writeFileSync(new URL('../src/daily-calendar.v1.json', import.meta.url), JSON.stringify(calendar, null, 2) + '\n');
console.log(`Wrote ${assignments.length} dates from ${assignments[0].date} to ${assignments.at(-1).date}.`);
