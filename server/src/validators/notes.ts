import { z } from 'zod';
import { colorSchema } from './common.js';

export const createFolderSchema = z.object({
  name: z.string().trim().min(1).max(100),
  color: colorSchema.optional(),
});

export const updateFolderSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  color: colorSchema.optional(),
});

export const createNoteSchema = z.object({
  title: z.string().trim().min(1).max(250),
  content: z.string().max(200000).optional(),
  folderId: z.string().min(1).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  isPinned: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});

export const updateNoteSchema = z.object({
  title: z.string().trim().min(1).max(250).optional(),
  content: z.string().max(200000).optional(),
  folderId: z.string().min(1).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  isPinned: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});

export const noteQuerySchema = z.object({
  folderId: z.string().min(1).optional(),
  search: z.string().trim().optional(),
  archived: z.enum(['true', 'false']).optional(),
  pinned: z.enum(['true', 'false']).optional(),
});
