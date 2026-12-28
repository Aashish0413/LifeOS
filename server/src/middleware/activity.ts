import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { invalidateSearchCache } from '../services/searchService.js';

export function logActivity(
  userId: string,
  action: string,
  entity: string,
  entityId?: string | null,
  metadata?: Record<string, unknown>,
): void {
  invalidateSearchCache(userId);
  prisma.activityLog
    .create({
      data: {
        userId,
        action,
        entity,
        entityId: entityId ?? null,
        metadata: (metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    })
    .catch((err) => {
      console.error('[Activity log failed]', err);
    });
}
