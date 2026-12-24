import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { logActivity } from '../middleware/activity.js';
import { formatDateOnly, parseDateOnly, utcToday } from '../utils/dates.js';
import type { z } from 'zod';
import type {
  createRoutineSchema,
  routineQuerySchema,
  toggleActiveSchema,
  toggleDateSchema,
  updateRoutineSchema,
} from '../validators/routines.js';
import { computeRoutineStats, overallRoutineSummary } from './routineStats.js';

const routineInclude = { completions: true };

export async function listRoutines(userId: string, query: z.infer<typeof routineQuerySchema>) {
  const referenceDate = query.date ? parseDateOnly(query.date) : utcToday();
  const routines = await prisma.routine.findMany({
    where: { userId, deletedAt: null },
    include: routineInclude,
    orderBy: { createdAt: 'asc' },
  });
  return routines.map((r) => computeRoutineStats(r, referenceDate));
}

export async function getRoutineStats(userId: string) {
  const routines = await prisma.routine.findMany({
    where: { userId, deletedAt: null },
    include: routineInclude,
  });
  return overallRoutineSummary(routines);
}

export async function getRoutine(userId: string, id: string) {
  const routine = await prisma.routine.findFirst({
    where: { id, userId, deletedAt: null },
    include: routineInclude,
  });
  if (!routine) throw new AppError(404, 'Routine not found', 'NOT_FOUND');
  return computeRoutineStats(routine);
}

export async function createRoutine(userId: string, input: z.infer<typeof createRoutineSchema>) {
  const routine = await prisma.routine.create({
    data: {
      userId,
      name: input.name,
      description: input.description ?? null,
      icon: input.icon,
      category: input.category,
      frequency: input.frequency,
      targetDays: input.targetDays,
      reminderTime: input.reminderTime ?? null,
      startDate: input.startDate ? parseDateOnly(input.startDate) : undefined,
      isActive: input.isActive,
      color: input.color,
    },
    include: routineInclude,
  });
  await logActivity(userId, 'CREATE_ROUTINE', 'Routine', routine.id);
  return computeRoutineStats(routine);
}

export async function updateRoutine(
  userId: string,
  id: string,
  input: z.infer<typeof updateRoutineSchema>,
) {
  await getRoutine(userId, id);
  const routine = await prisma.routine.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.icon !== undefined ? { icon: input.icon } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.frequency !== undefined ? { frequency: input.frequency } : {}),
      ...(input.targetDays !== undefined ? { targetDays: input.targetDays } : {}),
      ...(input.reminderTime !== undefined ? { reminderTime: input.reminderTime } : {}),
      ...(input.startDate !== undefined
        ? { startDate: input.startDate ? parseDateOnly(input.startDate) : utcToday() }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
    },
    include: routineInclude,
  });
  await logActivity(userId, 'UPDATE_ROUTINE', 'Routine', id);
  return computeRoutineStats(routine);
}

export async function deleteRoutine(userId: string, id: string) {
  await getRoutine(userId, id);
  await prisma.routine.update({ where: { id }, data: { deletedAt: new Date() } });
  await logActivity(userId, 'DELETE_ROUTINE', 'Routine', id);
  return { success: true };
}

export async function toggleRoutineDate(
  userId: string,
  id: string,
  input: z.infer<typeof toggleDateSchema>,
) {
  const routine = await prisma.routine.findFirst({
    where: { id, userId, deletedAt: null },
    include: routineInclude,
  });
  if (!routine) throw new AppError(404, 'Routine not found', 'NOT_FOUND');

  const date = parseDateOnly(input.date);
  const existing = await prisma.routineCompletion.findUnique({
    where: { routineId_date: { routineId: id, date } },
  });
  const desired = input.completed ?? !existing;

  if (desired) {
    if (!existing) {
      await prisma.routineCompletion.create({ data: { routineId: id, userId, date } });
    }
  } else if (existing) {
    await prisma.routineCompletion.delete({ where: { id: existing.id } });
  }

  const updated = await prisma.routine.findUniqueOrThrow({
    where: { id },
    include: routineInclude,
  });
  await logActivity(userId, 'TOGGLE_ROUTINE', 'Routine', id, {
    date: formatDateOnly(date),
    completed: desired,
  });
  return computeRoutineStats(updated);
}

export async function toggleRoutineActive(
  userId: string,
  id: string,
  input: z.infer<typeof toggleActiveSchema>,
) {
  await getRoutine(userId, id);
  const routine = await prisma.routine.update({
    where: { id },
    data: { isActive: input.isActive },
    include: routineInclude,
  });
  return computeRoutineStats(routine);
}
