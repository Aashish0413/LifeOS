import { AccountType, GoalStatus, Priority, Recurrence, RoutineFrequency, TaskStatus, type Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { logActivity } from '../middleware/activity.js';
import { invalidateUserCache } from '../middleware/authCache.js';
import { parseDateOnly, utcToday } from '../utils/dates.js';
import { buildWorkbook, type SheetSpec } from '../utils/export.js';
import type { z } from 'zod';
import type { exportQuerySchema, restoreSchema, updateSettingsSchema } from '../validators/settings.js';

const SETTING_FIELDS = [
  'theme',
  'accentColor',
  'sidebarCollapsed',
  'fontPreference',
  'taskReminders',
  'eventReminders',
  'routineReminders',
  'goalReminders',
  'dailySummary',
  'weeklySummary',
  'currency',
] as const;

const PROFILE_FIELDS = ['fullName', 'phone', 'bio', 'location', 'avatarUrl'] as const;

export async function getSettings(userId: string) {
  const [setting, profile] = await Promise.all([
    prisma.userSetting.findUnique({ where: { userId } }),
    prisma.userProfile.findUnique({ where: { userId } }),
  ]);
  return { setting, profile };
}

export async function updateSettings(userId: string, input: z.infer<typeof updateSettingsSchema>) {
  const settingData: Record<string, unknown> = {};
  for (const key of SETTING_FIELDS) {
    if (input[key] !== undefined) settingData[key] = input[key];
  }
  const profileData: Record<string, unknown> = {};
  for (const key of PROFILE_FIELDS) {
    if (input[key] !== undefined) profileData[key] = input[key];
  }

  await prisma.$transaction(async (tx) => {
    if (Object.keys(settingData).length) {
      await tx.userSetting.upsert({
        where: { userId },
        update: settingData,
        create: { userId, ...settingData } as Prisma.UserSettingUncheckedCreateInput,
      });
    }
    if (Object.keys(profileData).length) {
      await tx.userProfile.upsert({
        where: { userId },
        update: profileData,
        create: { userId, fullName: String(profileData.fullName ?? 'User'), ...profileData } as Prisma.UserProfileUncheckedCreateInput,
      });
    }
  });

  return getSettings(userId);
}

export async function getSessions(userId: string) {
  return prisma.session.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
    select: {
      id: true,
      userAgent: true,
      ipAddress: true,
      createdAt: true,
      expiresAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function logoutAll(userId: string) {
  const now = new Date();
  const [result] = await prisma.$transaction([
    prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    }),
    prisma.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    }),
  ]);
  invalidateUserCache(userId);
  await logActivity(userId, 'LOGOUT_ALL', 'Session');
  return { success: true, revoked: result.count };
}

export async function getActivity(userId: string, limit = 50) {
  return prisma.activityLog.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: Math.min(Math.max(limit, 1), 200),
  });
}

export type ExportType = z.infer<typeof exportQuerySchema>['type'];

export async function getExportData(userId: string, type: ExportType) {
  const wants = (key: ExportType) => type === 'all' || type === key;
  const result: Record<string, unknown> = {};

  if (wants('tasks')) {
    result.tasks = await prisma.task.findMany({
      where: { userId, deletedAt: null },
      include: { category: true, tags: true, subtasks: true },
      orderBy: { createdAt: 'asc' },
    });
  }
  if (wants('notes')) {
    result.notes = await prisma.note.findMany({
      where: { userId, deletedAt: null },
      include: { folder: true, tags: true },
      orderBy: { createdAt: 'asc' },
    });
  }
  if (wants('finance')) {
    const [accounts, incomes, expenses, budgets] = await Promise.all([
      prisma.financeAccount.findMany({ where: { userId } }),
      prisma.income.findMany({ where: { userId }, orderBy: { date: 'asc' } }),
      prisma.expense.findMany({ where: { userId }, orderBy: { date: 'asc' } }),
      prisma.budget.findMany({ where: { userId }, include: { categories: true } }),
    ]);
    result.accounts = accounts;
    result.incomes = incomes;
    result.expenses = expenses;
    result.budgets = budgets;
  }
  if (wants('goals')) {
    result.goals = await prisma.goal.findMany({
      where: { userId, deletedAt: null },
      include: { milestones: true, progressHistory: true },
      orderBy: { createdAt: 'asc' },
    });
  }
  if (wants('events')) {
    result.events = await prisma.event.findMany({
      where: { userId, deletedAt: null },
      orderBy: { startAt: 'asc' },
    });
  }
  if (wants('routines')) {
    result.routines = await prisma.routine.findMany({
      where: { userId, deletedAt: null },
      include: { completions: true },
      orderBy: { createdAt: 'asc' },
    });
  }
  if (type === 'all') {
    const [user, notifications] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, role: true, profile: true, setting: true },
      }),
      prisma.notification.findMany({ where: { userId } }),
    ]);
    result.profile = user?.profile ?? null;
    result.setting = user?.setting ?? null;
    result.notifications = notifications;
  }

  return result;
}

function toSheet(name: string, rows: Array<Record<string, unknown>>, fields: string[]): SheetSpec {
  return {
    name,
    columns: fields,
    rows: rows.map((row) => {
      const out: Record<string, unknown> = {};
      for (const f of fields) {
        const value = row[f];
        out[f] = value instanceof Date ? value.toISOString() : Array.isArray(value) ? JSON.stringify(value) : value ?? '';
      }
      return out;
    }),
  };
}

export async function buildExportWorkbook(userId: string, type: ExportType) {
  const data = await getExportData(userId, type);
  const sheets: SheetSpec[] = [];
  const arr = (key: string): Array<Record<string, unknown>> =>
    Array.isArray(data[key]) ? (data[key] as Array<Record<string, unknown>>) : [];

  if (arr('tasks').length) {
    sheets.push(toSheet('Tasks', arr('tasks'), ['id', 'title', 'description', 'priority', 'status', 'startDate', 'dueDate', 'completedAt', 'recurring', 'categoryId', 'tags', 'subtasks']));
  }
  if (arr('notes').length) {
    sheets.push(toSheet('Notes', arr('notes'), ['id', 'title', 'content', 'folderId', 'isPinned', 'isArchived', 'tags', 'updatedAt']));
  }
  if (arr('goals').length) {
    sheets.push(toSheet('Goals', arr('goals'), ['id', 'title', 'description', 'category', 'targetValue', 'currentValue', 'targetDate', 'priority', 'status', 'milestones', 'progressHistory']));
  }
  if (arr('events').length) {
    sheets.push(toSheet('Events', arr('events'), ['id', 'title', 'description', 'startAt', 'endAt', 'category', 'location', 'priority', 'color']));
  }
  if (arr('routines').length) {
    sheets.push(toSheet('Routines', arr('routines'), ['id', 'name', 'description', 'icon', 'category', 'frequency', 'targetDays', 'reminderTime', 'startDate', 'isActive', 'completions']));
  }
  if (arr('incomes').length) {
    sheets.push(toSheet('Incomes', arr('incomes'), ['id', 'title', 'category', 'amount', 'date', 'accountId', 'description']));
  }
  if (arr('expenses').length) {
    sheets.push(toSheet('Expenses', arr('expenses'), ['id', 'title', 'category', 'amount', 'date', 'paymentMethod', 'accountId', 'description']));
  }
  if (arr('accounts').length) {
    sheets.push(toSheet('Accounts', arr('accounts'), ['id', 'name', 'type', 'balance', 'currency']));
  }
  if (arr('budgets').length) {
    sheets.push(toSheet('Budgets', arr('budgets'), ['id', 'month', 'totalLimit', 'categories']));
  }
  if (!sheets.length) {
    sheets.push({ name: 'LifeOS', columns: ['Info'], rows: [{ Info: 'No data available for export' }] });
  }
  return buildWorkbook(sheets);
}

const asStr = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const asNum = (v: unknown): number | undefined => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};
const asBool = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined);
const asDate = (v: unknown): Date | undefined => {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v;
  if (typeof v === 'string' && v) {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? parseDateOnly(v) : new Date(v);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return undefined;
};
const asEnum = <T extends string>(v: unknown, values: readonly T[]): T | undefined =>
  typeof v === 'string' && (values as readonly string[]).includes(v) ? (v as T) : undefined;

async function validRef<T extends { id: string }>(
  find: () => Promise<T | null>,
): Promise<string | null> {
  return (await find())?.id ?? null;
}

export async function restoreData(userId: string, raw: z.infer<typeof restoreSchema>) {
  const payload = (raw.data && typeof raw.data === 'object'
    ? raw.data
    : raw) as Record<string, unknown>;
  const list = (key: string): Array<Record<string, unknown>> =>
    Array.isArray(payload[key])
      ? (payload[key] as unknown[]).filter(
          (item): item is Record<string, unknown> => !!item && typeof item === 'object',
        )
      : [];

  const counts: Record<string, number> = {};

  const accountMap = new Map<string, string>();
  for (const item of list('accounts')) {
    const name = asStr(item.name);
    if (!name) continue;
    const id = asStr(item.id);
    const existing = id
      ? await prisma.financeAccount.findFirst({ where: { id, userId } })
      : null;
    const data = {
      name,
      type: asEnum(item.type, Object.values(AccountType)) ?? AccountType.BANK,
      balance: asNum(item.balance) ?? 0,
      currency: asStr(item.currency) ?? 'NPR',
    };
    const saved = existing
      ? await prisma.financeAccount.update({ where: { id: existing.id }, data })
      : await prisma.financeAccount.create({ data: { userId, ...data } });
    if (id) accountMap.set(id, saved.id);
    counts.accounts = (counts.accounts ?? 0) + 1;
  }

  const categoryMap = new Map<string, string>();
  for (const item of list('categories') as Array<Record<string, unknown>>) {
    const name = asStr(item.name) ?? asStr(item.title);
    const id = asStr(item.id);
    if (!name) continue;
    const cat = await prisma.taskCategory.upsert({
      where: { userId_name: { userId, name } },
      update: { color: asStr(item.color) ?? '#0D9568' },
      create: { userId, name, color: asStr(item.color) ?? '#0D9568' },
    });
    if (id) categoryMap.set(id, cat.id);
  }

  const folderMap = new Map<string, string>();
  for (const item of list('folders') as Array<Record<string, unknown>>) {
    const name = asStr(item.name);
    const id = asStr(item.id);
    if (!name) continue;
    const folder = await prisma.noteFolder.upsert({
      where: { userId_name: { userId, name } },
      update: { color: asStr(item.color) ?? '#0D9568' },
      create: { userId, name, color: asStr(item.color) ?? '#0D9568' },
    });
    if (id) folderMap.set(id, folder.id);
  }

  for (const item of list('tasks')) {
    const title = asStr(item.title);
    if (!title) continue;
    const status = asEnum(item.status, Object.values(TaskStatus)) ?? TaskStatus.TODO;
    const id = asStr(item.id);
    const existing = id
      ? await prisma.task.findFirst({ where: { id, userId } })
      : null;
    const categoryRef = asStr(item.categoryId);
    const categoryId = categoryRef
      ? (categoryMap.get(categoryRef) ??
        (await validRef(() =>
          prisma.taskCategory.findFirst({ where: { id: categoryRef, userId } }),
        )))
      : null;
    const data = {
      title,
      description: asStr(item.description) ?? null,
      priority: asEnum(item.priority, Object.values(Priority)) ?? Priority.MEDIUM,
      status,
      startDate: asDate(item.startDate) ?? null,
      dueDate: asDate(item.dueDate) ?? null,
      completedAt: asDate(item.completedAt) ?? (status === TaskStatus.DONE ? new Date() : null),
      categoryId,
      recurring: asEnum(item.recurring, Object.values(Recurrence)) ?? Recurrence.NONE,
    };
    if (existing) {
      await prisma.task.update({ where: { id: existing.id }, data });
    } else {
      await prisma.task.create({ data: { userId, ...data } });
    }
    counts.tasks = (counts.tasks ?? 0) + 1;
  }

  for (const item of list('notes')) {
    const title = asStr(item.title);
    if (!title) continue;
    const id = asStr(item.id);
    const existing = id
      ? await prisma.note.findFirst({ where: { id, userId } })
      : null;
    const folderRef = asStr(item.folderId);
    const folderId = folderRef
      ? (folderMap.get(folderRef) ??
        (await validRef(() =>
          prisma.noteFolder.findFirst({ where: { id: folderRef, userId } }),
        )))
      : null;
    const data = {
      title,
      content: asStr(item.content) ?? '',
      folderId,
      isPinned: asBool(item.isPinned) ?? false,
      isArchived: asBool(item.isArchived) ?? false,
    };
    if (existing) {
      await prisma.note.update({ where: { id: existing.id }, data });
    } else {
      await prisma.note.create({ data: { userId, ...data } });
    }
    counts.notes = (counts.notes ?? 0) + 1;
  }

  for (const item of list('events')) {
    const title = asStr(item.title);
    const startAt = asDate(item.startAt);
    const endAt = asDate(item.endAt) ?? startAt;
    if (!title || !startAt || !endAt) continue;
    const id = asStr(item.id);
    const existing = id
      ? await prisma.event.findFirst({ where: { id, userId } })
      : null;
    const data = {
      title,
      description: asStr(item.description) ?? null,
      startAt,
      endAt,
      category: asStr(item.category) ?? 'Personal',
      location: asStr(item.location) ?? null,
      reminderMinutes: asNum(item.reminderMinutes) ?? null,
      priority: asEnum(item.priority, Object.values(Priority)) ?? Priority.MEDIUM,
      color: asStr(item.color) ?? '#0D9568',
    };
    if (existing) {
      await prisma.event.update({ where: { id: existing.id }, data });
    } else {
      await prisma.event.create({ data: { userId, ...data } });
    }
    counts.events = (counts.events ?? 0) + 1;
  }

  for (const item of list('routines')) {
    const name = asStr(item.name);
    if (!name) continue;
    const id = asStr(item.id);
    const existing = id
      ? await prisma.routine.findFirst({ where: { id, userId } })
      : null;
    const data = {
      name,
      description: asStr(item.description) ?? null,
      icon: asStr(item.icon) ?? 'Sun',
      category: asStr(item.category) ?? 'Morning',
      frequency: asEnum(item.frequency, Object.values(RoutineFrequency)) ?? RoutineFrequency.DAILY,
      targetDays: asNum(item.targetDays) ?? 7,
      reminderTime: asStr(item.reminderTime) ?? null,
      startDate: asDate(item.startDate) ?? utcToday(),
      isActive: asBool(item.isActive) ?? true,
      color: asStr(item.color) ?? '#0D9568',
    };
    const routine = existing
      ? await prisma.routine.update({ where: { id: existing.id }, data })
      : await prisma.routine.create({ data: { userId, ...data } });
    for (const c of Array.isArray(item.completions) ? item.completions : []) {
      if (!c || typeof c !== 'object') continue;
      const date = asDate((c as Record<string, unknown>).date);
      if (!date) continue;
      await prisma.routineCompletion.upsert({
        where: { routineId_date: { routineId: routine.id, date } },
        update: {},
        create: { routineId: routine.id, userId, date },
      });
    }
    counts.routines = (counts.routines ?? 0) + 1;
  }

  for (const item of list('goals')) {
    const title = asStr(item.title);
    if (!title) continue;
    const id = asStr(item.id);
    const existing = id
      ? await prisma.goal.findFirst({ where: { id, userId } })
      : null;
    const targetValue = asNum(item.targetValue) ?? 100;
    const currentValue = asNum(item.currentValue) ?? 0;
    const data = {
      title,
      description: asStr(item.description) ?? null,
      category: asStr(item.category) ?? 'Personal Development',
      startDate: asDate(item.startDate) ?? utcToday(),
      targetDate: asDate(item.targetDate) ?? null,
      targetValue,
      currentValue,
      priority: asEnum(item.priority, Object.values(Priority)) ?? Priority.MEDIUM,
      status:
        asEnum(item.status, Object.values(GoalStatus)) ??
        (currentValue >= targetValue ? GoalStatus.COMPLETED : GoalStatus.ACTIVE),
      color: asStr(item.color) ?? '#0D9568',
    };
    const goal = existing
      ? await prisma.goal.update({ where: { id: existing.id }, data })
      : await prisma.goal.create({ data: { userId, ...data } });
    for (const m of Array.isArray(item.milestones) ? item.milestones : []) {
      if (!m || typeof m !== 'object') continue;
      const rec = m as Record<string, unknown>;
      const mTitle = asStr(rec.title);
      if (!mTitle) continue;
      await prisma.goalMilestone.create({
        data: {
          goalId: goal.id,
          title: mTitle,
          isCompleted: asBool(rec.isCompleted) ?? false,
          targetDate: asDate(rec.targetDate) ?? null,
        },
      });
    }
    counts.goals = (counts.goals ?? 0) + 1;
  }

  for (const item of list('incomes')) {
    const title = asStr(item.title);
    const amount = asNum(item.amount);
    const date = asDate(item.date);
    if (!title || amount === undefined || !date) continue;
    const id = asStr(item.id);
    const existing = id
      ? await prisma.income.findFirst({ where: { id, userId } })
      : null;
    const accountRef = asStr(item.accountId);
    const accountId = accountRef
      ? (accountMap.get(accountRef) ??
        (await validRef(() =>
          prisma.financeAccount.findFirst({ where: { id: accountRef, userId } }),
        )))
      : null;
    const data = {
      title,
      category: asStr(item.category) ?? 'Salary',
      amount,
      date,
      accountId,
      description: asStr(item.description) ?? null,
    };
    if (existing) await prisma.income.update({ where: { id: existing.id }, data });
    else await prisma.income.create({ data: { userId, ...data } });
    counts.incomes = (counts.incomes ?? 0) + 1;
  }

  for (const item of list('expenses')) {
    const title = asStr(item.title);
    const amount = asNum(item.amount);
    const date = asDate(item.date);
    if (!title || amount === undefined || !date) continue;
    const id = asStr(item.id);
    const existing = id
      ? await prisma.expense.findFirst({ where: { id, userId } })
      : null;
    const accountRef = asStr(item.accountId);
    const accountId = accountRef
      ? (accountMap.get(accountRef) ??
        (await validRef(() =>
          prisma.financeAccount.findFirst({ where: { id: accountRef, userId } }),
        )))
      : null;
    const data = {
      title,
      category: asStr(item.category) ?? 'Other',
      amount,
      date,
      paymentMethod: asStr(item.paymentMethod) ?? 'Cash',
      accountId,
      description: asStr(item.description) ?? null,
    };
    if (existing) await prisma.expense.update({ where: { id: existing.id }, data });
    else await prisma.expense.create({ data: { userId, ...data } });
    counts.expenses = (counts.expenses ?? 0) + 1;
  }

  await logActivity(userId, 'RESTORE_DATA', 'User', userId, { counts });
  return { success: true, restored: counts };
}
