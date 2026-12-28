import { prisma } from '../config/prisma.js';
import {
  addUtcDays,
  clampPercent,
  dateRange,
  dayName,
  formatDateOnly,
  formatMonthLabel,
  utcToday,
} from '../utils/dates.js';
import { computeRoutineStats, goalPercent, routineAppliesOnDate } from './routineStats.js';

export type AnalyticsRange = '7d' | '30d' | '3m' | '1y';

const RANGE_DAYS: Record<AnalyticsRange, number> = {
  '7d': 7,
  '30d': 30,
  '3m': 90,
  '1y': 365,
};

export async function getAnalytics(userId: string, range: AnalyticsRange = '30d') {
  const today = utcToday();
  const days = RANGE_DAYS[range];
  const start = addUtcDays(today, -(days - 1));
  const prevStart = addUtcDays(start, -days);
  const last7 = dateRange(addUtcDays(today, -6), today);

  const [tasks, events, routines, goals] = await Promise.all([
    prisma.task.findMany({
      where: { userId, deletedAt: null },
      select: { id: true, title: true, status: true, dueDate: true, completedAt: true, createdAt: true },
    }),
    prisma.event.findMany({
      where: { userId, deletedAt: null },
      select: { id: true, startAt: true, endAt: true, category: true },
    }),
    prisma.routine.findMany({
      where: { userId, deletedAt: null },
      include: { completions: { select: { id: true, date: true, completedAt: true } } },
    }),
    prisma.goal.findMany({
      where: { userId, deletedAt: null },
      select: {
        id: true,
        title: true,
        category: true,
        currentValue: true,
        targetValue: true,
        status: true,
      },
    }),
  ]);

  const inRange = (d: Date | null | undefined) =>
    !!d && d >= start && d < addUtcDays(today, 1);
  const inPrevRange = (d: Date | null | undefined) =>
    !!d && d >= prevStart && d < start;

  const completedInRange = tasks.filter((t) => inRange(t.completedAt));
  const completedInPrev = tasks.filter((t) => inPrevRange(t.completedAt));
  const dueInRange = tasks.filter((t) => inRange(t.dueDate));

  const activeRoutines = routines.filter((r) => r.isActive);
  const rangeDaysList = dateRange(start, today);
  let expectedRoutineDays = 0;
  let completedRoutineDays = 0;
  let prevExpectedRoutineDays = 0;
  let prevCompletedRoutineDays = 0;
  const prevDaysList = dateRange(prevStart, addUtcDays(start, -1));

  for (const r of activeRoutines) {
    const done = new Set(r.completions.map((c) => formatDateOnly(c.date)));
    for (const d of rangeDaysList) {
      if (routineAppliesOnDate(r, d)) {
        expectedRoutineDays++;
        if (done.has(formatDateOnly(d)!)) completedRoutineDays++;
      }
    }
    for (const d of prevDaysList) {
      if (routineAppliesOnDate(r, d)) {
        prevExpectedRoutineDays++;
        if (done.has(formatDateOnly(d)!)) prevCompletedRoutineDays++;
      }
    }
  }

  const taskRate = dueInRange.length
    ? clampPercent((dueInRange.filter((t) => t.status === 'DONE').length / dueInRange.length) * 100)
    : clampPercent(tasks.length ? (tasks.filter((t) => t.status === 'DONE').length / tasks.length) * 100 : 0);
  const routineRate = clampPercent(
    expectedRoutineDays ? (completedRoutineDays / expectedRoutineDays) * 100 : 0,
  );
  const productivityScore = Math.round((taskRate + routineRate) / 2);

  const prevTaskRate = clampPercent(
    tasks.length ? (completedInPrev.length / Math.max(tasks.length, 1)) * 100 : 0,
  );
  const prevRoutineRate = clampPercent(
    prevExpectedRoutineDays ? (prevCompletedRoutineDays / prevExpectedRoutineDays) * 100 : 0,
  );
  const productivityChange = Math.round(productivityScore - (prevTaskRate + prevRoutineRate) / 2);

  const countByDate = (items: Array<Date | null>, dates: Date[]) => {
    const map = new Map<string, number>();
    for (const d of items) {
      if (!d) continue;
      const k = formatDateOnly(d)!;
      map.set(k, (map.get(k) ?? 0) + 1);
    }
    return dates.map((d) => map.get(formatDateOnly(d)!) ?? 0);
  };
  const dueByDate = new Map<string, number>();
  for (const t of tasks) {
    const k = formatDateOnly(t.dueDate);
    if (k) dueByDate.set(k, (dueByDate.get(k) ?? 0) + 1);
  }
  const completedByDate = new Map<string, number>();
  for (const t of completedInRange) {
    const k = formatDateOnly(t.completedAt)!;
    completedByDate.set(k, (completedByDate.get(k) ?? 0) + 1);
  }
  const createdByDate = countByDate(
    tasks.map((t) => t.createdAt),
    last7,
  );
  const routineDoneByDate = new Map<string, Set<string>>();
  for (const r of activeRoutines) {
    routineDoneByDate.set(r.id, new Set(r.completions.map((c) => formatDateOnly(c.date)!)));
  }

  const bucketCount = days <= 7 ? 7 : days <= 30 ? 6 : days <= 90 ? 6 : 12;
  const bucketSize = Math.ceil(days / bucketCount);
  const productivityTrend = Array.from({ length: bucketCount }, (_, i) => {
    const from = addUtcDays(start, i * bucketSize);
    const end = addUtcDays(from, bucketSize - 1);
    const bucketDays = dateRange(from, end > today ? today : end);
    let expected = 0;
    let done = 0;

    for (const d of bucketDays) {
      const k = formatDateOnly(d)!;
      expected += dueByDate.get(k) ?? 0;
      done += completedByDate.get(k) ?? 0;
      for (const r of activeRoutines) {
        if (routineAppliesOnDate(r, d)) {
          expected++;
          if (routineDoneByDate.get(r.id)!.has(k)) done++;
        }
      }
    }
    const label =
      range === '1y' || range === '3m'
        ? formatMonthLabel(from.toISOString().slice(0, 7))
        : dayName(from);
    return { label, value: expected ? clampPercent((done / expected) * 100) : 0 };
  });

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'DONE').length;
  const taskWeekly = last7.map((d, i) => ({
    day: dayName(d),
    completed: completedByDate.get(formatDateOnly(d)!) ?? 0,
    created: createdByDate[i],
  }));

  const routineStats = routines.map((r) => computeRoutineStats(r, today));
  const dailyConsistency = last7.map((d) => {
    const k = formatDateOnly(d)!;
    let total = 0;
    let completed = 0;
    for (const r of activeRoutines) {
      if (!routineAppliesOnDate(r, d)) continue;
      total++;
      if (routineDoneByDate.get(r.id)!.has(k)) completed++;
    }
    return { date: k, day: dayName(d), completed, total, percent: clampPercent(total ? (completed / total) * 100 : 0) };
  });

  const rangeEvents = events.filter((e) => inRange(e.startAt));
  const categoryHours = new Map<string, number>();
  for (const e of rangeEvents) {
    const hours = Math.max(0, (e.endAt.getTime() - e.startAt.getTime()) / 3_600_000);
    categoryHours.set(e.category, (categoryHours.get(e.category) ?? 0) + hours);
  }
  const totalHours = Math.round(
    Array.from(categoryHours.values()).reduce((a, b) => a + b, 0) * 10,
  ) / 10;

  const weekdayDistribution = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => {
    const matching = rangeEvents.filter((e) => dayName(e.startAt) === day);
    return {
      day,
      hours: Math.round(
        matching.reduce((a, e) => a + (e.endAt.getTime() - e.startAt.getTime()) / 3_600_000, 0) * 10,
      ) / 10,
      events: matching.length,
    };
  });

  const eventsByDate = new Map<string, number>();
  for (const e of rangeEvents) {
    const k = formatDateOnly(e.startAt)!;
    eventsByDate.set(k, (eventsByDate.get(k) ?? 0) + 1);
  }
  const weeklyActivity = last7.map((d) => {
    const k = formatDateOnly(d)!;
    let routineCount = 0;
    for (const done of routineDoneByDate.values()) if (done.has(k)) routineCount++;
    return {
      day: dayName(d),
      date: k,
      tasks: completedByDate.get(k) ?? 0,
      events: eventsByDate.get(k) ?? 0,
      routines: routineCount,
    };
  });

  return {
    range,
    productivityScore,
    productivityChange,
    productivityTrend,
    tasks: {
      total: totalTasks,
      completed: completedTasks,
      pending: totalTasks - completedTasks,
      completionRate: clampPercent(totalTasks ? (completedTasks / totalTasks) * 100 : 0),
      weekly: taskWeekly,
    },
    routines: {
      successRate: routineRate,
      currentStreak: routineStats.reduce((max, s) => Math.max(max, s.streak), 0),
      longestStreak: routineStats.reduce((max, s) => Math.max(max, s.longestStreak), 0),
      dailyConsistency,
    },
    goals: {
      total: goals.length,
      completed: goals.filter((g) => g.status === 'COMPLETED').length,
      active: goals.filter((g) => g.status === 'ACTIVE').length,
      overallProgress: goals.length
        ? clampPercent(goals.reduce((a, g) => a + goalPercent(g), 0) / goals.length)
        : 0,
      progress: goals.map((g) => ({
        id: g.id,
        title: g.title,
        category: g.category,
        percent: goalPercent(g),
        currentValue: g.currentValue,
        targetValue: g.targetValue,
        status: g.status,
      })),
    },
    schedule: {
      totalHours,
      byCategory: Array.from(categoryHours.entries())
        .map(([category, hours]) => ({ category, hours: Math.round(hours * 10) / 10 }))
        .sort((a, b) => b.hours - a.hours),
      weeklyDistribution: weekdayDistribution,
    },
    weeklyActivity,
  };
}
