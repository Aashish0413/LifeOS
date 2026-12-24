import { RoutineFrequency } from '@prisma/client';
import { z } from 'zod';
import { colorSchema, dateOnlySchema } from './common.js';

export const createRoutineSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  icon: z.string().trim().max(60).optional(),
  category: z.string().trim().max(100).optional(),
  frequency: z.nativeEnum(RoutineFrequency).optional(),
  targetDays: z.coerce.number().int().min(1).max(7).optional(),
  reminderTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:mm')
    .nullable()
    .optional(),
  startDate: dateOnlySchema.optional(),
  isActive: z.boolean().optional(),
  color: colorSchema.optional(),
});

export const updateRoutineSchema = createRoutineSchema.partial();

export const toggleDateSchema = z.object({
  date: dateOnlySchema,
  completed: z.boolean().optional(),
});

export const toggleActiveSchema = z.object({
  isActive: z.boolean(),
});

export const routineQuerySchema = z.object({
  date: dateOnlySchema.optional(),
});
