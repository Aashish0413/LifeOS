import { GoalStatus, type Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { logActivity } from '../middleware/activity.js';
import { clampPercent, formatDateOnly, parseDateOnly, utcToday } from '../utils/dates.js';
import type { z } from 'zod';
import type {
  addProgressSchema,
  createGoalSchema,
  createMilestoneSchema,
  goalQuerySchema,
  updateGoalSchema,
  updateMilestoneSchema,
} from '../validators/goals.js';
import { goalPercent } from './routineStats.js';

const goalInclude = {
  milestones: { orderBy: { createdAt: 'asc' } },
  progressHistory: { orderBy: { recordedAt: 'asc' } },
} satisfies Prisma.GoalInclude;

const decorated = (goal: Prisma.GoalGetPayload<{ include: typeof goalInclude }>) => ({
  ...goal,
  progressPercent: goalPercent(goal),
  startDate: formatDateOnly(goal.startDate),
  targetDate: formatDateOnly(goal.targetDate),
});

export async function listGoals(userId: string, query: z.infer<typeof goalQuerySchema>) {
  const goals = await prisma.goal.findMany({
    where: {
      userId,
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: goalInclude,
    orderBy: { createdAt: 'asc' },
  });
  return goals.map(decorated);
}

export async function getGoalStats(userId: string) {
  const goals = await prisma.goal.findMany({
    where: { userId, deletedAt: null },
    select: { status: true, targetDate: true, currentValue: true, targetValue: true },
  });
  const today = utcToday();
  const total = goals.length;
  return {
    percent: total
      ? clampPercent(goals.reduce((sum, g) => sum + goalPercent(g), 0) / total)
      : 0,
    completed: goals.filter((g) => g.status === GoalStatus.COMPLETED).length,
    active: goals.filter((g) => g.status === GoalStatus.ACTIVE).length,
    overdue: goals.filter(
      (g) =>
        g.status === GoalStatus.ACTIVE && g.targetDate && parseDateOnly(g.targetDate) < today,
    ).length,
    total,
  };
}

export async function getGoal(userId: string, id: string) {
  const goal = await prisma.goal.findFirst({
    where: { id, userId, deletedAt: null },
    include: goalInclude,
  });
  if (!goal) throw new AppError(404, 'Goal not found', 'NOT_FOUND');
  return decorated(goal);
}

export async function createGoal(userId: string, input: z.infer<typeof createGoalSchema>) {
  const currentValue = input.currentValue ?? 0;
  const targetValue = input.targetValue ?? 100;
  const status =
    input.status ?? (currentValue >= targetValue ? GoalStatus.COMPLETED : GoalStatus.ACTIVE);

  const goal = await prisma.goal.create({
    data: {
      userId,
      title: input.title,
      description: input.description ?? null,
      category: input.category,
      startDate: input.startDate ? parseDateOnly(input.startDate) : undefined,
      targetDate: input.targetDate ? parseDateOnly(input.targetDate) : null,
      targetValue,
      currentValue,
      priority: input.priority,
      status,
      color: input.color,
      milestones: input.milestones?.length
        ? { create: input.milestones.map((title) => ({ title })) }
        : undefined,
      progressHistory:
        currentValue > 0 ? { create: [{ value: currentValue, note: 'Initial progress' }] } : undefined,
    },
    include: goalInclude,
  });
  await logActivity(userId, 'CREATE_GOAL', 'Goal', goal.id);
  return decorated(goal);
}

export async function updateGoal(
  userId: string,
  id: string,
  input: z.infer<typeof updateGoalSchema>,
) {
  const existing = await getGoal(userId, id);
  const currentValue = input.currentValue ?? existing.currentValue;
  const targetValue = input.targetValue ?? existing.targetValue;
  const valueChanged = input.currentValue !== undefined && input.currentValue !== existing.currentValue;
  const status =
    valueChanged && currentValue >= targetValue
      ? GoalStatus.COMPLETED
      : (input.status ?? existing.status);

  const goal = await prisma.goal.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.startDate !== undefined
        ? { startDate: input.startDate ? parseDateOnly(input.startDate) : utcToday() }
        : {}),
      ...(input.targetDate !== undefined
        ? { targetDate: input.targetDate ? parseDateOnly(input.targetDate) : null }
        : {}),
      ...(input.targetValue !== undefined ? { targetValue } : {}),
      ...(input.currentValue !== undefined ? { currentValue } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      status,
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(valueChanged
        ? { progressHistory: { create: { value: currentValue, note: input.note ?? null } } }
        : {}),
    },
    include: goalInclude,
  });
  await logActivity(userId, 'UPDATE_GOAL', 'Goal', id);
  return decorated(goal);
}

export async function deleteGoal(userId: string, id: string) {
  await getGoal(userId, id);
  await prisma.goal.update({ where: { id }, data: { deletedAt: new Date() } });
  await logActivity(userId, 'DELETE_GOAL', 'Goal', id);
  return { success: true };
}

export async function addGoalProgress(
  userId: string,
  id: string,
  input: z.infer<typeof addProgressSchema>,
) {
  const existing = await getGoal(userId, id);
  const goal = await prisma.goal.update({
    where: { id },
    data: {
      currentValue: input.value,
      status: input.value >= existing.targetValue ? GoalStatus.COMPLETED : existing.status,
      progressHistory: { create: { value: input.value, note: input.note ?? null } },
    },
    include: goalInclude,
  });
  await logActivity(userId, 'ADD_GOAL_PROGRESS', 'Goal', id, { value: input.value });
  return decorated(goal);
}

export async function createMilestone(
  userId: string,
  goalId: string,
  input: z.infer<typeof createMilestoneSchema>,
) {
  await getGoal(userId, goalId);
  return prisma.goalMilestone.create({
    data: {
      goalId,
      title: input.title,
      targetDate: input.targetDate ? parseDateOnly(input.targetDate) : null,
    },
  });
}

export async function updateMilestone(
  userId: string,
  goalId: string,
  milestoneId: string,
  input: z.infer<typeof updateMilestoneSchema>,
) {
  await getGoal(userId, goalId);
  const milestone = await prisma.goalMilestone.findFirst({
    where: { id: milestoneId, goalId },
  });
  if (!milestone) throw new AppError(404, 'Milestone not found', 'NOT_FOUND');
  return prisma.goalMilestone.update({
    where: { id: milestoneId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.isCompleted !== undefined
        ? { isCompleted: input.isCompleted, completedAt: input.isCompleted ? new Date() : null }
        : {}),
    },
  });
}

export async function deleteMilestone(userId: string, goalId: string, milestoneId: string) {
  await getGoal(userId, goalId);
  const result = await prisma.goalMilestone.deleteMany({ where: { id: milestoneId, goalId } });
  if (result.count === 0) throw new AppError(404, 'Milestone not found', 'NOT_FOUND');
  return { success: true };
}
