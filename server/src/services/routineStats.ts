import type { Goal, Routine, RoutineCompletion } from '@prisma/client';
import {
  addUtcDays,
  clampPercent,
  dateRange,
  dayName,
  diffUtcDays,
  formatDateOnly,
  parseDateOnly,
  utcToday,
} from '../utils/dates.js';

export interface RoutineWithCompletions extends Routine {
  completions: Array<Pick<RoutineCompletion, 'id' | 'date' | 'completedAt'>>;
}

export function routineAppliesOnDate(routine: Routine, date: Date): boolean {
  if (date < parseDateOnly(routine.startDate)) return false;
  const day = date.getUTCDay();
  switch (routine.frequency) {
    case 'WEEKDAYS':
      return day >= 1 && day <= 5;
    case 'WEEKENDS':
      return day === 0 || day === 6;
    default:
      return true;
  }
}

export function expectedDates(routine: Routine, from: Date, to: Date): Date[] {
  return dateRange(from, to).filter((d) => routineAppliesOnDate(routine, d));
}

export interface RoutineStats {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  category: string;
  frequency: string;
  targetDays: number;
  reminderTime: string | null;
  startDate: string | null;
  isActive: boolean;
  color: string;
  completedToday: boolean;
  completedThisWeek: number;
  streak: number;
  longestStreak: number;
  missedDays: number;
  completionRate: number;
  history: Array<{ date: string; completed: boolean }>;
  completions: Array<{ id: string; date: string; completedAt: string }>;
}

export function computeRoutineStats(
  routine: RoutineWithCompletions,
  today = utcToday(),
  historyDays = 30,
): RoutineStats {
  const key = (d: Date) => formatDateOnly(d)!;
  const completedDates = new Set(routine.completions.map((c) => key(c.date)));
  const from = addUtcDays(today, -(historyDays - 1));
  const dates = dateRange(from, today);

  let streak = 0;
  let cursor = completedDates.has(key(today)) ? today : addUtcDays(today, -1);
  const start = parseDateOnly(routine.startDate);
  for (let i = 0; i < 366 && cursor >= start; i++) {
    if (!routineAppliesOnDate(routine, cursor)) {
      cursor = addUtcDays(cursor, -1);
      continue;
    }
    if (completedDates.has(key(cursor))) {
      streak++;
      cursor = addUtcDays(cursor, -1);
    } else {
      break;
    }
  }

  let longestStreak = 0;
  let currentLongest = 0;
  for (const d of dates) {
    if (!routineAppliesOnDate(routine, d)) continue;
    if (completedDates.has(key(d))) {
      currentLongest++;
      longestStreak = Math.max(longestStreak, currentLongest);
    } else {
      currentLongest = 0;
    }
  }
  longestStreak = Math.max(longestStreak, streak);

  const weekStart = addUtcDays(today, -6);
  const weekExpected = expectedDates(routine, weekStart, today);
  const completedThisWeek = weekExpected.filter((d) => completedDates.has(key(d))).length;
  const expectedTotal = dates.filter((d) => routineAppliesOnDate(routine, d));
  const completedTotal = expectedTotal.filter((d) => completedDates.has(key(d))).length;

  return {
    id: routine.id,
    name: routine.name,
    description: routine.description,
    icon: routine.icon,
    category: routine.category,
    frequency: routine.frequency,
    targetDays: routine.targetDays,
    reminderTime: routine.reminderTime,
    startDate: formatDateOnly(routine.startDate),
    isActive: routine.isActive,
    color: routine.color,
    completedToday: completedDates.has(key(today)),
    completedThisWeek,
    streak,
    longestStreak,
    missedDays: expectedTotal.length - completedTotal,
    completionRate: clampPercent(expectedTotal.length ? (completedTotal / expectedTotal.length) * 100 : 0),
    history: dates.map((d) => ({ date: key(d), completed: completedDates.has(key(d)) })),
    completions: routine.completions
      .map((c) => ({
        id: c.id,
        date: formatDateOnly(c.date) ?? '',
        completedAt: c.completedAt.toISOString(),
      }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export function overallRoutineSummary(routines: RoutineWithCompletions[], today = utcToday()) {
  const active = routines.filter((r) => r.isActive);
  const weekStart = addUtcDays(today, -6);
  let completed = 0;
  let expected = 0;

  for (const routine of active) {
    const expectedDatesForWeek = expectedDates(routine, weekStart, today);
    expected += expectedDatesForWeek.length;
    completed += expectedDatesForWeek.filter((d) =>
      routine.completions.some((c) => diffUtcDays(c.date, d) === 0),
    ).length;
  }

  const stats = active.map((r) => computeRoutineStats(r, today));
  return {
    percent: clampPercent(expected ? (completed / expected) * 100 : 0),
    completed,
    total: expected,
    streak: stats.reduce((max, s) => Math.max(max, s.streak), 0),
    longestStreak: stats.reduce((max, s) => Math.max(max, s.longestStreak), 0),
    weekly: dateRange(weekStart, today).map((d) => {
      let dayCompleted = 0;
      let dayTotal = 0;
      for (const routine of active) {
        if (!routineAppliesOnDate(routine, d)) continue;
        dayTotal++;
        if (routine.completions.some((c) => diffUtcDays(c.date, d) === 0)) dayCompleted++;
      }
      return { date: formatDateOnly(d)!, day: dayName(d), completed: dayCompleted, total: dayTotal };
    }),
  };
}

export function goalPercent(goal: Pick<Goal, 'currentValue' | 'targetValue'>): number {
  if (goal.targetValue <= 0) return 0;
  return Math.round(clampPercent((goal.currentValue / goal.targetValue) * 100));
}
