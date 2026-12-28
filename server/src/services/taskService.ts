import { Prisma, Recurrence, TaskStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { logActivity } from '../middleware/activity.js';
import { invalidateSearchCache } from './searchService.js';
import { addUtcMonths, addUtcDays, clampPercent, parseDateOnly, utcToday } from '../utils/dates.js';
import type { z } from 'zod';
import type {
  createSubtaskSchema,
  createTaskCategorySchema,
  createTaskSchema,
  taskQuerySchema,
  updateSubtaskSchema,
  updateTaskSchema,
} from '../validators/tasks.js';

const taskInclude = {
  category: true,
  tags: true,
  subtasks: { orderBy: { position: 'asc' } },
  attachments: true,
} satisfies Prisma.TaskInclude;

const PRIORITY_ORDER: Record<string, number> = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

async function assertCategory(userId: string, categoryId: string | null | undefined) {
  if (!categoryId) return;
  const cat = await prisma.taskCategory.findFirst({ where: { id: categoryId, userId } });
  if (!cat) throw new AppError(400, 'Task category not found', 'INVALID_CATEGORY');
}

function tagConnectOrCreate(userId: string, names?: string[]) {
  if (!names) return undefined;
  const unique = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean)));
  return {
    connectOrCreate: unique.map((name) => ({
      where: { userId_name: { userId, name } },
      create: { userId, name },
    })),
  };
}

function nextRecurrenceDate(from: Date | null, recurrence: Recurrence): Date | null {
  const base = from ?? utcToday();
  switch (recurrence) {
    case 'DAILY':
      return addUtcDays(base, 1);
    case 'WEEKLY':
      return addUtcDays(base, 7);
    case 'MONTHLY':
      return addUtcMonths(base, 1);
    default:
      return null;
  }
}

export async function listTasks(userId: string, query: z.infer<typeof taskQuerySchema>) {
  let orderBy: Prisma.TaskOrderByWithRelationInput[] = [{ createdAt: 'desc' }];
  switch (query.sort) {
    case 'dueDate':
      orderBy = [{ dueDate: 'asc' }, { createdAt: 'desc' }];
      break;
    case 'title':
      orderBy = [{ title: 'asc' }];
      break;
    case 'updatedAt':
      orderBy = [{ updatedAt: 'desc' }];
      break;
    case 'priority':
      orderBy = [{ priority: 'desc' }, { dueDate: 'asc' }];
      break;
    default:
      break;
  }

  const tasks = await prisma.task.findMany({
    where: {
      userId,
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.from || query.to
        ? {
            dueDate: {
              ...(query.from ? { gte: parseDateOnly(query.from) } : {}),
              ...(query.to ? { lte: parseDateOnly(query.to) } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: taskInclude,
    orderBy,
  });

  if (query.sort === 'priority') {
    return tasks.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
  }
  return tasks;
}

export async function getTaskStats(userId: string) {
  const tasks = await prisma.task.findMany({
    where: { userId, deletedAt: null },
    select: { status: true, dueDate: true },
  });
  const today = utcToday();
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === TaskStatus.DONE).length;
  const overdue = tasks.filter(
    (t) => t.status !== TaskStatus.DONE && t.dueDate && parseDateOnly(t.dueDate) < today,
  ).length;
  return {
    total,
    completed,
    pending: total - completed,
    overdue,
    completionPercent: clampPercent(total ? (completed / total) * 100 : 0),
  };
}

export async function getTask(userId: string, id: string) {
  const task = await prisma.task.findFirst({ where: { id, userId, deletedAt: null }, include: taskInclude });
  if (!task) throw new AppError(404, 'Task not found', 'NOT_FOUND');
  return task;
}

export async function createTask(userId: string, input: z.infer<typeof createTaskSchema>) {
  await assertCategory(userId, input.categoryId);
  const status = input.status ?? TaskStatus.TODO;

  const task = await prisma.task.create({
    data: {
      userId,
      title: input.title,
      description: input.description ?? null,
      priority: input.priority,
      status,
      startDate: input.startDate ? parseDateOnly(input.startDate) : null,
      dueDate: input.dueDate ? parseDateOnly(input.dueDate) : null,
      completedAt: status === TaskStatus.DONE ? new Date() : null,
      categoryId: input.categoryId ?? null,
      recurring: input.recurring,
      tags: tagConnectOrCreate(userId, input.tagNames),
      subtasks: input.subtasks?.length
        ? {
            create: input.subtasks.map((title, position) => ({ title, position })),
          }
        : undefined,
      attachments: input.attachments?.length
        ? { create: input.attachments.map((a) => ({ ...a, userId })) }
        : undefined,
    },
    include: taskInclude,
  });

  await logActivity(userId, 'CREATE_TASK', 'Task', task.id, { title: task.title });
  return task;
}

export async function updateTask(
  userId: string,
  id: string,
  input: z.infer<typeof updateTaskSchema>,
) {
  const existing = await getTask(userId, id);
  await assertCategory(userId, input.categoryId);

  const statusChanged = input.status !== undefined && input.status !== existing.status;
  const completedAt =
    input.status === TaskStatus.DONE
      ? existing.completedAt ?? new Date()
      : input.status !== undefined
        ? null
        : undefined;

  const task = await prisma.task.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(completedAt !== undefined ? { completedAt } : {}),
      ...(input.startDate !== undefined
        ? { startDate: input.startDate ? parseDateOnly(input.startDate) : null }
        : {}),
      ...(input.dueDate !== undefined
        ? { dueDate: input.dueDate ? parseDateOnly(input.dueDate) : null }
        : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.recurring !== undefined ? { recurring: input.recurring } : {}),
      ...(input.position !== undefined ? { position: input.position } : {}),
      ...(input.tagNames !== undefined ? { tags: tagConnectOrCreate(userId, input.tagNames) } : {}),
    },
    include: taskInclude,
  });

  if (
    statusChanged &&
    input.status === TaskStatus.DONE &&
    task.recurring !== Recurrence.NONE
  ) {
    const nextDue = nextRecurrenceDate(task.dueDate, task.recurring);
    await prisma.task.create({
      data: {
        userId,
        title: task.title,
        description: task.description,
        priority: task.priority,
        status: TaskStatus.TODO,
        startDate: nextDue,
        dueDate: nextDue,
        categoryId: task.categoryId,
        recurring: task.recurring,
        tags: { connect: task.tags.map((t) => ({ id: t.id })) },
        subtasks: {
          create: task.subtasks.map((s) => ({ title: s.title, position: s.position })),
        },
      },
    });
  }

  await logActivity(userId, 'UPDATE_TASK', 'Task', id, { status: task.status });
  return task;
}

export async function deleteTask(userId: string, id: string) {
  await getTask(userId, id);
  await prisma.task.update({ where: { id }, data: { deletedAt: new Date() } });
  await logActivity(userId, 'DELETE_TASK', 'Task', id);
  return { success: true };
}

export async function createSubtask(
  userId: string,
  taskId: string,
  input: z.infer<typeof createSubtaskSchema>,
) {
  await getTask(userId, taskId);
  const count = await prisma.subtask.count({ where: { taskId } });
  invalidateSearchCache(userId);
  return prisma.subtask.create({
    data: { taskId, title: input.title, position: count },
  });
}

export async function updateSubtask(
  userId: string,
  taskId: string,
  subtaskId: string,
  input: z.infer<typeof updateSubtaskSchema>,
) {
  await getTask(userId, taskId);
  const subtask = await prisma.subtask.findFirst({ where: { id: subtaskId, taskId } });
  if (!subtask) throw new AppError(404, 'Subtask not found', 'NOT_FOUND');
  invalidateSearchCache(userId);
  return prisma.subtask.update({
    where: { id: subtaskId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.isCompleted !== undefined ? { isCompleted: input.isCompleted } : {}),
    },
  });
}

export async function listTaskCategories(userId: string) {
  return prisma.taskCategory.findMany({ where: { userId }, orderBy: { name: 'asc' } });
}

export async function createTaskCategory(
  userId: string,
  input: z.infer<typeof createTaskCategorySchema>,
) {
  const category = await prisma.taskCategory.create({
    data: { userId, name: input.name, color: input.color },
  });
  await logActivity(userId, 'CREATE_TASK_CATEGORY', 'TaskCategory', category.id);
  return category;
}
