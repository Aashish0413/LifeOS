import { prisma } from '../config/prisma.js';
import {
  addUtcDays,
  clampPercent,
  dateRange,
  dayName,
  diffUtcDays,
  endOfUtcMonth,
  formatDateLabel,
  formatDateOnly,
  parseDateOnly,
  startOfUtcMonth,
  startOfUtcWeek,
  utcToday,
} from '../utils/dates.js';
import { computeRoutineStats, expectedDates, goalPercent } from './routineStats.js';

function greetingSubtitle(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Here is what your day looks like.';
  if (hour < 17) return 'Keep your momentum going this afternoon.';
  return 'Wind down and review what you accomplished today.';
}

function sparklineFromCounts(days: Date[], counts: Map<string, number>): number[] {
  return days.map((d) => counts.get(formatDateOnly(d)!) ?? 0);
}

export async function getDashboard(userId: string) {
  const today = utcToday();
  const todayKey = formatDateOnly(today)!;
  const yesterday = addUtcDays(today, -1);
  const yesterdayKey = formatDateOnly(yesterday)!;
  const monthStart = startOfUtcMonth(today);
  const monthEnd = endOfUtcMonth(today);
  const prevMonthStart = startOfUtcMonth(addUtcDays(monthStart, -1));
  const weekStart = startOfUtcWeek(today);
  const sevenDaysAgo = addUtcDays(today, -6);

  const [
    user,
    tasks,
    events,
    routines,
    goals,
    notes,
    unreadCount,
    prevMonthEvents,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, profile: true },
    }),
    prisma.task.findMany({
      where: { userId, deletedAt: null },
      select: {
        id: true,
        title: true,
        priority: true,
        status: true,
        dueDate: true,
        completedAt: true,
        category: { select: { name: true } },
      },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    }),
    prisma.event.findMany({
      where: {
        userId,
        deletedAt: null,
        startAt: { gte: addUtcDays(monthStart, -8), lt: addUtcDays(addUtcDays(monthEnd, 1), 8) },
      },
      orderBy: { startAt: 'asc' },
    }),
    prisma.routine.findMany({
      where: { userId, deletedAt: null },
      include: { completions: { select: { id: true, date: true, completedAt: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.goal.findMany({
      where: { userId, deletedAt: null },
      select: {
        id: true,
        title: true,
        category: true,
        targetDate: true,
        status: true,
        color: true,
        currentValue: true,
        targetValue: true,
        progressHistory: {
          select: { value: true, recordedAt: true },
          orderBy: { recordedAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.note.findMany({
      where: { userId, deletedAt: null },
      select: {
        id: true,
        title: true,
        content: true,
        updatedAt: true,
        folder: { select: { name: true } },
      },
      orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
      take: 12,
    }),
    prisma.notification.count({ where: { userId, isRead: false } }),
    prisma.event.count({
      where: {
        userId,
        deletedAt: null,
        startAt: { gte: prevMonthStart, lt: monthStart },
      },
    }),
  ]);

  if (!user) return null;

  const fullName = user.profile?.fullName ?? user.email.split('@')[0];
  const firstName = fullName.trim().split(/\s+/)[0] || 'there';

  const last7Days = dateRange(addUtcDays(today, -6), today);
  const completionsByDay = new Map<string, number>();
  const weekStartKey = formatDateOnly(weekStart)!;
  const prevWeekStart = addUtcDays(weekStart, -7);
  const prevWeekStartKey = formatDateOnly(prevWeekStart)!;
  let totalDueToday = 0;
  let completedToday = 0;
  let completedYesterday = 0;
  let totalTasks = 0;
  let completedTasks = 0;
  let prevWeekCompletedTasks = 0;
  let thisWeekCompletedTasks = 0;
  let thisWeekDue = 0;
  let prevWeekDue = 0;

  for (const t of tasks) {
    totalTasks++;
    if (t.status === 'DONE') completedTasks++;
    const due = formatDateOnly(t.dueDate);
    if (due === todayKey) {
      totalDueToday++;
      if (t.status === 'DONE') completedToday++;
    }
    if (due !== null && due >= weekStartKey && due <= todayKey) thisWeekDue++;
    if (due !== null && due >= prevWeekStartKey && due < weekStartKey) prevWeekDue++;
    if (t.completedAt) {
      const cKey = formatDateOnly(t.completedAt)!;
      completionsByDay.set(cKey, (completionsByDay.get(cKey) ?? 0) + 1);
      if (cKey === yesterdayKey) completedYesterday++;
      if (t.completedAt >= prevWeekStart && t.completedAt < weekStart) prevWeekCompletedTasks++;
      if (t.completedAt >= weekStart) thisWeekCompletedTasks++;
    }
  }
  const dueTodayCount = totalDueToday;

  const monthEvents = events.filter((e) => {
    const d = parseEventDate(e.startAt);
    return d >= monthStart && d < addUtcDays(monthEnd, 1);
  });
  const weeksInMonth = Math.ceil(dateRange(monthStart, monthEnd).length / 7);
  const eventWeekCounts = new Map<string, number>();
  for (const e of monthEvents) {
    const idx = Math.min(
      weeksInMonth - 1,
      Math.floor(diffUtcDays(parseEventDate(e.startAt), monthStart) / 7),
    );
    const k = `w${idx}`;
    eventWeekCounts.set(k, (eventWeekCounts.get(k) ?? 0) + 1);
  }
  const eventSparkline = Array.from({ length: Math.max(4, weeksInMonth) }, (_, i) =>
    eventWeekCounts.get(`w${i}`) ?? 0,
  );

  const goalPercents = goals.map((g) => goalPercent(g));
  const goalOverallPercent = goalPercents.length
    ? clampPercent(goalPercents.reduce((a, b) => a + b, 0) / goalPercents.length)
    : 0;

  const allHistory = goals.flatMap((g) =>
    g.progressHistory.map((h) => ({
      date: h.recordedAt,
      percent: goalPercent({ currentValue: h.value, targetValue: g.targetValue }),
    })),
  );
  const lastWeekPercent = allHistory
    .filter((h) => h.date <= addUtcDays(today, -7))
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, goals.length || 1);
  const goalDelta = lastWeekPercent.length
    ? Math.round(
        goalOverallPercent -
          lastWeekPercent.reduce((a, b) => a + b.percent, 0) / lastWeekPercent.length,
      )
    : 0;

  const goalSparkline = Array.from({ length: 4 }, (_, i) => {
    const from = addUtcDays(today, -(4 - i) * 7);
    const to = addUtcDays(today, -(3 - i) * 7);
    const bucket = allHistory.filter((h) => h.date > from && h.date <= to);
    return bucket.length
      ? Math.round(bucket.reduce((a, b) => a + b.percent, 0) / bucket.length)
      : 0;
  });

  const todaySchedule = events
    .filter((e) => formatDateOnly(e.startAt) === todayKey)
    .map((e) => ({
      id: e.id,
      title: e.title,
      startAt: e.startAt.toISOString(),
      endAt: e.endAt.toISOString(),
      category: e.category,
      color: e.color,
      location: e.location,
      status: e.endAt < new Date() ? 'COMPLETED' : e.startAt <= new Date() ? 'IN_PROGRESS' : 'UPCOMING',
    }));

  const calendarEvents = events.map((e) => ({
    id: e.id,
    title: e.title,
    date: formatDateOnly(e.startAt)!,
    startAt: e.startAt.toISOString(),
    endAt: e.endAt.toISOString(),
    category: e.category,
    color: e.color,
  }));

  const visibleTasks = tasks
    .filter((t) => t.status !== 'DONE' || formatDateOnly(t.completedAt) === todayKey)
    .slice(0, 25)
    .map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      status: t.status,
      dueDate: formatDateOnly(t.dueDate),
      category: t.category?.name ?? null,
      completedAt: t.completedAt ? t.completedAt.toISOString() : null,
    }));

  const routineStats = routines.map((r) => computeRoutineStats(r, today));
  const routineStatsById = new Map(routineStats.map((s) => [s.id, s]));
  const activeRoutines = routines.filter((r) => r.isActive);
  const weekStartMinus6 = addUtcDays(today, -6);
  let routineExpectedThisWeek = 0;
  let routineCompletedThisWeek = 0;
  const routineDatesByDay = new Map<string, number>();
  for (const r of activeRoutines) {
    routineExpectedThisWeek += expectedDates(r, weekStartMinus6, today).length;
    routineCompletedThisWeek += routineStatsById.get(r.id)!.completedThisWeek;
    const dates = new Set(r.completions.map((c) => formatDateOnly(c.date)!));
    for (const d of dates) routineDatesByDay.set(d, (routineDatesByDay.get(d) ?? 0) + 1);
  }
  const routineWeekly = {
    percent: clampPercent(
      routineExpectedThisWeek ? (routineCompletedThisWeek / routineExpectedThisWeek) * 100 : 0,
    ),
    completed: routineCompletedThisWeek,
    total: routineExpectedThisWeek,
    streak: routineStats.reduce((max, s) => Math.max(max, s.streak), 0),
  };

  const dashboardGoals = goals.map((g) => ({
    id: g.id,
    title: g.title,
    category: g.category,
    percent: goalPercent(g),
    targetDate: formatDateOnly(g.targetDate),
    status: g.status,
    color: g.color,
  }));
  const goalOverall = {
    percent: goalOverallPercent,
    completed: goals.filter((g) => g.status === 'COMPLETED').length,
    active: goals.filter((g) => g.status === 'ACTIVE').length,
    overdue: goals.filter(
      (g) => g.status === 'ACTIVE' && g.targetDate && parseDateOnly(g.targetDate) < today,
    ).length,
  };

  const mappedNotes = notes.map((n) => ({
    id: n.id,
    title: n.title,
    content: n.content,
    category: n.folder?.name ?? 'General',
    folderName: n.folder?.name ?? null,
    updatedAt: n.updatedAt.toISOString(),
  }));

  const taskCompletionRate = clampPercent(totalTasks ? (completedTasks / totalTasks) * 100 : 0);
  const routineSuccessRate = routineWeekly.percent;
  const prevWeekRoutineExpected = activeRoutines.length * 7;
  let prevWeekRoutineCompleted = 0;
  for (const r of activeRoutines) {
    const seen = new Set<string>();
    for (const c of r.completions) {
      const k = formatDateOnly(c.date)!;
      if (k >= prevWeekStartKey && k < weekStartKey) seen.add(k);
    }
    prevWeekRoutineCompleted += seen.size;
  }
  const previousScore = Math.round(
    (clampPercent(prevWeekDue ? (prevWeekCompletedTasks / prevWeekDue) * 100 : taskCompletionRate) +
      clampPercent(
        prevWeekRoutineExpected ? (prevWeekRoutineCompleted / prevWeekRoutineExpected) * 100 : 0,
      )) /
      2,
  );
  const productivityScore = Math.round(
    (clampPercent(thisWeekDue ? (thisWeekCompletedTasks / thisWeekDue) * 100 : taskCompletionRate) +
      routineSuccessRate) /
      2,
  );
  const productivityChange = productivityScore - previousScore;

  const weekly = dateRange(sevenDaysAgo, today).map((d) => {
    const k = formatDateOnly(d)!;
    return {
      day: dayName(d),
      tasks: completionsByDay.get(k) ?? 0,
      routines: routineDatesByDay.get(k) ?? 0,
    };
  });

  return {
    greeting: {
      firstName,
      dateLabel: formatDateLabel(today),
      subtitle: greetingSubtitle(),
    },
    stats: {
      tasksToday: {
        completed: completedToday,
        total: dueTodayCount,
        delta: completedToday - completedYesterday,
        sparkline: sparklineFromCounts(last7Days, completionsByDay),
      },
      eventsThisMonth: {
        total: monthEvents.length,
        delta: monthEvents.length - prevMonthEvents,
        sparkline: eventSparkline,
      },
      goalProgress: {
        percent: goalOverallPercent,
        delta: goalDelta,
        sparkline: goalSparkline,
      },
    },
    todaySchedule,
    calendarEvents,
    tasks: visibleTasks,
    routines: routineStats,
    routineWeekly,
    goals: dashboardGoals,
    goalOverall,
    notes: mappedNotes,
    analyticsPreview: {
      productivityScore,
      productivityChange,
      weekly,
      taskCompletionRate,
      routineSuccessRate,
      trend: weekly.map((w) => ({ label: w.day, value: w.tasks + w.routines })),
    },
    profilePreview: {
      fullName,
      email: user.email,
      avatarUrl: user.profile?.avatarUrl ?? null,
      bio: user.profile?.bio ?? null,
      location: user.profile?.location ?? null,
      phone: user.profile?.phone ?? null,
    },
    notifications: { unreadCount },
  };
}

function parseEventDate(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}
