import { boards, canOpen, type Progress } from './solo.ts';

// First appearances set the boundaries. A smaller teaching board never
// takes the player back to a previous chapter.
const landmarks = [
  { start: 0, name: 'First stops', icon: '🏠' },
  { start: boards.findIndex((b) => b.rows === 5), name: 'New blocks', icon: '🏘️' },
  { start: boards.findIndex((b) => b.oneWay?.length), name: 'One-way streets', icon: '➡️' },
  { start: boards.findIndex((b) => b.rows === 6), name: 'Across town', icon: '🏙️' },
  { start: boards.findIndex((b) => b.parcels?.length), name: 'Parcel pickups', icon: '📦' },
  { start: boards.findIndex((b) => b.bridges?.length), name: 'One-use bridges', icon: '🌉' },
  { start: boards.findIndex((b) => b.singleUse), name: 'No repeats', icon: '1️⃣' },
  { start: boards.findIndex((b) => b.rows === 7), name: 'City shortcuts', icon: '🗺️' },
  { start: boards.findIndex((b) => b.rows === 8), name: 'Grand tour', icon: '🏁' },
];

export const chapters = landmarks.map((chapter, i) => ({
  ...chapter,
  end: landmarks[i + 1]?.start ?? boards.length,
}));

// decode() has already excluded scores from incompatible board revisions.
// A null best still counts toward completion and unlocks.
export function hasMedal(best: Progress, index: number) {
  return index < best.length && best[index] === boards[index].shortest;
}

export function chapterProgress(best: Progress, dev: boolean) {
  return chapters.map((chapter) => {
    const levels = boards.slice(chapter.start, chapter.end).map((board, offset) => {
      const index = chapter.start + offset;
      const completed = index < best.length;
      const perfect = hasMedal(best, index);
      const locked = !canOpen(index, best, dev);
      return { index, board, locked, completed, perfect, needsMedal: completed && !perfect };
    });
    return {
      ...chapter,
      levels,
      completed: levels.filter((level) => level.completed).length,
      medals: levels.filter((level) => level.perfect).length,
    };
  });
}
