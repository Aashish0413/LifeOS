import { Priority, Recurrence, TaskStatus } from '@prisma/client';
import { z } from 'zod';
import { colorSchema, dateOnlySchema, optionalDateOnly } from './common.js';

const attachmentSchema = z.object({
  fileName: z.string().trim().min(1),
  originalName: z.string().trim().min(1),
  mimeType: z.string().trim().min(1),
  size: z.coerce.number().int().min(0),
  url: z.string().trim().min(1),
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().trim().max(10000).nullable().optional(),
  priority: z.nativeEnum(Priority).optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  startDate: dateOnlySchema.optional().nullable(),
  dueDate: dateOnlySchema.optional().nullable(),
  categoryId: z.string().min(1).nullable().optional(),
  tagNames: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  recurring: z.nativeEnum(Recurrence).optional(),
  subtasks: z.array(z.string().trim().min(1).max(300)).max(50).optional(),
  attachments: z.array(attachmentSchema).max(20).optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().trim().max(10000).nullable().optional(),
  priority: z.nativeEnum(Priority).optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  startDate: dateOnlySchema.optional().nullable(),
  dueDate: dateOnlySchema.optional().nullable(),
  categoryId: z.string().min(1).nullable().optional(),
  tagNames: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  recurring: z.nativeEnum(Recurrence).optional(),
  position: z.coerce.number().int().optional(),
});

export const taskQuerySchema = z.object({
  status: z.nativeEnum(TaskStatus).optional(),
  priority: z.nativeEnum(Priority).optional(),
  search: z.string().trim().optional(),
  from: dateOnlySchema.optional(),
  to: dateOnlySchema.optional(),
  sort: z.enum(['createdAt', 'dueDate', 'priority', 'title', 'updatedAt']).optional(),
});

export const createSubtaskSchema = z.object({
  title: z.string().trim().min(1).max(300),
});

export const updateSubtaskSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  isCompleted: z.boolean().optional(),
});

export const createTaskCategorySchema = z.object({
  name: z.string().trim().min(1).max(100),
  color: colorSchema.optional(),
});

export { optionalDateOnly };
