import { ThemeMode } from '@prisma/client';
import { z } from 'zod';

export const updateSettingsSchema = z.object({
  theme: z.nativeEnum(ThemeMode).optional(),
  accentColor: z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/).optional(),
  sidebarCollapsed: z.boolean().optional(),
  fontPreference: z.string().trim().min(1).max(80).optional(),
  taskReminders: z.boolean().optional(),
  eventReminders: z.boolean().optional(),
  routineReminders: z.boolean().optional(),
  goalReminders: z.boolean().optional(),
  dailySummary: z.boolean().optional(),
  weeklySummary: z.boolean().optional(),
  currency: z.string().trim().min(3).max(10).optional(),
  fullName: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  bio: z.string().trim().max(1000).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  avatarUrl: z.string().trim().max(1000).nullable().optional(),
});

export const exportQuerySchema = z.object({
  type: z.enum(['all', 'tasks', 'notes', 'finance', 'goals', 'events', 'routines']).default('all'),
  format: z.enum(['xlsx', 'json']).default('xlsx'),
});

export const restoreSchema = z.object({
  data: z.record(z.string(), z.unknown()).optional(),
  tasks: z.array(z.record(z.string(), z.unknown())).optional(),
  notes: z.array(z.record(z.string(), z.unknown())).optional(),
  goals: z.array(z.record(z.string(), z.unknown())).optional(),
  events: z.array(z.record(z.string(), z.unknown())).optional(),
  routines: z.array(z.record(z.string(), z.unknown())).optional(),
  incomes: z.array(z.record(z.string(), z.unknown())).optional(),
  expenses: z.array(z.record(z.string(), z.unknown())).optional(),
});
