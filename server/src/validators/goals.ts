import { GoalStatus, Priority } from '@prisma/client';
import { z } from 'zod';
import { colorSchema, dateOnlySchema } from './common.js';

export const createGoalSchema = z.object({
  title: z.string().trim().min(1).max(250),
  description: z.string().trim().max(5000).nullable().optional(),
  category: z.string().trim().max(100).optional(),
  startDate: dateOnlySchema.optional(),
  targetDate: dateOnlySchema.optional().nullable(),
  targetValue: z.coerce.number().positive().optional(),
  currentValue: z.coerce.number().min(0).optional(),
  priority: z.nativeEnum(Priority).optional(),
  status: z.nativeEnum(GoalStatus).optional(),
  color: colorSchema.optional(),
  milestones: z.array(z.string().trim().min(1).max(250)).max(30).optional(),
});

export const updateGoalSchema = z.object({
  title: z.string().trim().min(1).max(250).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  category: z.string().trim().max(100).optional(),
  startDate: dateOnlySchema.optional(),
  targetDate: dateOnlySchema.optional().nullable(),
  targetValue: z.coerce.number().positive().optional(),
  currentValue: z.coerce.number().min(0).optional(),
  priority: z.nativeEnum(Priority).optional(),
  status: z.nativeEnum(GoalStatus).optional(),
  color: colorSchema.optional(),
  note: z.string().trim().max(500).optional(),
});

export const goalQuerySchema = z.object({
  status: z.nativeEnum(GoalStatus).optional(),
  category: z.string().trim().optional(),
  search: z.string().trim().optional(),
});

export const addProgressSchema = z.object({
  value: z.coerce.number().min(0),
  note: z.string().trim().max(500).nullable().optional(),
});

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(250),
  targetDate: dateOnlySchema.optional().nullable(),
});

export const updateMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(250).optional(),
  isCompleted: z.boolean().optional(),
});
