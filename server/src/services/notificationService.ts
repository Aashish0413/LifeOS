import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import type { z } from 'zod';
import type { createNotificationSchema } from '../validators/notifications.js';

export async function listNotifications(userId: string) {
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);
  return { items, unreadCount };
}

export async function markRead(userId: string, id: string) {
  const result = await prisma.notification.updateMany({
    where: { id, userId },
    data: { isRead: true },
  });
  if (result.count === 0) throw new AppError(404, 'Notification not found', 'NOT_FOUND');
  return prisma.notification.findUniqueOrThrow({ where: { id } });
}

export async function markAllRead(userId: string) {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
  return { success: true, updated: result.count };
}

export async function createNotification(
  userId: string,
  input: z.infer<typeof createNotificationSchema>,
) {
  return prisma.notification.create({
    data: {
      userId,
      title: input.title,
      message: input.message,
      type: input.type,
      link: input.link ?? null,
    },
  });
}

export async function deleteNotification(userId: string, id: string) {
  const result = await prisma.notification.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw new AppError(404, 'Notification not found', 'NOT_FOUND');
  return { success: true };
}
