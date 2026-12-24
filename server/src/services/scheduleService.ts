import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { logActivity } from '../middleware/activity.js';
import { parseDateOnly } from '../utils/dates.js';
import type { z } from 'zod';
import type {
  createEventCategorySchema,
  createEventSchema,
  eventQuerySchema,
  updateEventSchema,
} from '../validators/schedule.js';

function parseBoundary(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return parseDateOnly(value);
  }
  return new Date(value);
}

export async function listEvents(userId: string, query: z.infer<typeof eventQuerySchema>) {
  const from = parseBoundary(query.from);
  const to = parseBoundary(query.to);
  return prisma.event.findMany({
    where: {
      userId,
      deletedAt: null,
      ...(from || to
        ? { startAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
        : {}),
      ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
              { location: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: { startAt: 'asc' },
  });
}

export async function getEvent(userId: string, id: string) {
  const event = await prisma.event.findFirst({ where: { id, userId, deletedAt: null } });
  if (!event) throw new AppError(404, 'Event not found', 'NOT_FOUND');
  return event;
}

export async function createEvent(userId: string, input: z.infer<typeof createEventSchema>) {
  const startAt = new Date(input.startAt);
  const endAt = new Date(input.endAt);
  const overlapping = await prisma.event.findMany({
    where: {
      userId,
      deletedAt: null,
      startAt: { lt: endAt },
      endAt: { gt: startAt },
    },
    orderBy: { startAt: 'asc' },
    take: 10,
  });

  const overlapWarning = overlapping.map(
    (e) =>
      `Overlaps with "${e.title}" (${e.startAt.toISOString()} - ${e.endAt.toISOString()})`,
  );

  const event = await prisma.event.create({
    data: {
      userId,
      title: input.title,
      description: input.description ?? null,
      startAt,
      endAt,
      category: input.category,
      location: input.location ?? null,
      reminderMinutes: input.reminderMinutes ?? null,
      priority: input.priority,
      color: input.color,
    },
  });

  await logActivity(userId, 'CREATE_EVENT', 'Event', event.id, { title: event.title });
  return { ...event, overlapWarning };
}

export async function updateEvent(
  userId: string,
  id: string,
  input: z.infer<typeof updateEventSchema>,
) {
  await getEvent(userId, id);
  const event = await prisma.event.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.startAt !== undefined ? { startAt: new Date(input.startAt) } : {}),
      ...(input.endAt !== undefined ? { endAt: new Date(input.endAt) } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.reminderMinutes !== undefined ? { reminderMinutes: input.reminderMinutes } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
    },
  });
  await logActivity(userId, 'UPDATE_EVENT', 'Event', id);
  return event;
}

export async function deleteEvent(userId: string, id: string) {
  await getEvent(userId, id);
  await prisma.event.update({ where: { id }, data: { deletedAt: new Date() } });
  await logActivity(userId, 'DELETE_EVENT', 'Event', id);
  return { success: true };
}

export async function listEventCategories(userId: string) {
  return prisma.eventCategory.findMany({
    where: { userId },
    orderBy: { name: 'asc' },
  });
}

export async function createEventCategory(
  userId: string,
  input: z.infer<typeof createEventCategorySchema>,
) {
  const category = await prisma.eventCategory.create({
    data: { userId, name: input.name, color: input.color },
  });
  await logActivity(userId, 'CREATE_EVENT_CATEGORY', 'EventCategory', category.id);
  return category;
}

export async function deleteEventCategory(userId: string, id: string) {
  const result = await prisma.eventCategory.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw new AppError(404, 'Category not found', 'NOT_FOUND');
  return { success: true };
}
