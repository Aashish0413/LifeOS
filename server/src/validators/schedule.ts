import { Priority } from '@prisma/client';
import { z } from 'zod';
import { colorSchema, isoDateTimeSchema } from './common.js';

const baseEvent = {
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).nullable().optional(),
  startAt: isoDateTimeSchema,
  endAt: isoDateTimeSchema,
  category: z.string().trim().min(1).max(100).default('Personal'),
  location: z.string().trim().max(300).nullable().optional(),
  reminderMinutes: z.coerce.number().int().min(0).max(10080).nullable().optional(),
  priority: z.nativeEnum(Priority).optional(),
  color: colorSchema.optional(),
};

export const createEventSchema = z
  .object(baseEvent)
  .refine((data) => new Date(data.endAt) >= new Date(data.startAt), {
    message: 'endAt must be after or equal to startAt',
    path: ['endAt'],
  });

export const updateEventSchema = z
  .object({
    title: baseEvent.title.optional(),
    description: baseEvent.description,
    startAt: baseEvent.startAt.optional(),
    endAt: baseEvent.endAt.optional(),
    category: baseEvent.category.optional(),
    location: baseEvent.location,
    reminderMinutes: baseEvent.reminderMinutes,
    priority: baseEvent.priority,
    color: baseEvent.color.optional(),
  })
  .refine(
    (data) => !data.startAt || !data.endAt || new Date(data.endAt) >= new Date(data.startAt),
    { message: 'endAt must be after or equal to startAt', path: ['endAt'] },
  );

export const eventQuerySchema = z.object({
  from: isoDateTimeSchema.optional(),
  to: isoDateTimeSchema.optional(),
  category: z.string().trim().optional(),
  search: z.string().trim().optional(),
});

export const createEventCategorySchema = z.object({
  name: z.string().trim().min(1).max(100),
  color: colorSchema.optional(),
});
