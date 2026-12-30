import { GameEntry, PartialDate } from '../types/hltb';

export const MS_PER_DAY = 86_400_000;

export const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function fullPartialDateToMs(date: PartialDate): number | null {
  if (date.precision !== 'full' || !date.year || !date.month || !date.day) {
    return null;
  }
  return Date.UTC(date.year, date.month - 1, date.day);
}

export function medianOf(sortedNumbers: number[]): number | null {
  if (sortedNumbers.length === 0) return null;
  const mid = Math.floor(sortedNumbers.length / 2);
  if (sortedNumbers.length % 2 === 1) {
    return sortedNumbers[mid];
  }
  return (sortedNumbers[mid - 1] + sortedNumbers[mid]) / 2;
}

export function averageScoreOf(list: GameEntry[]): number | null {
  const rated = list.filter((g) => g.reviewScore !== null);
  if (rated.length === 0) return null;
  const total = rated.reduce((sum, g) => sum + (g.reviewScore ?? 0), 0);
  return Math.round((total / rated.length) * 10) / 10;
}

export function inScoreBucket(scoreVal: number, bucket: number): boolean {
  if (bucket === 10) return scoreVal >= 1 && scoreVal <= 15;
  if (bucket === 100) return scoreVal >= 96 && scoreVal <= 100;
  return scoreVal >= bucket - 4 && scoreVal <= bucket + 5;
}

export function classifyPlaystyle(g: GameEntry): { label: string; seconds: number } {
  if (g.completionistSeconds > 0) {
    return { label: 'Completionist', seconds: g.completionistSeconds };
  }
  if (g.mainPlusSidesSeconds > 0) {
    return { label: 'Main + Sides', seconds: g.mainPlusSidesSeconds };
  }
  if (g.mainStorySeconds > 0) {
    return { label: 'Main Story', seconds: g.mainStorySeconds };
  }
  if (g.multiPlayerSeconds > 0 || g.coOpSeconds > 0) {
    return {
      label: 'Multi-Player / Co-Op',
      seconds: g.multiPlayerSeconds + g.coOpSeconds,
    };
  }
  if (g.effectivePlaytimeSeconds > 0) {
    return { label: 'General Progress', seconds: g.effectivePlaytimeSeconds };
  }
  return { label: 'Unlogged Time', seconds: 0 };
}
