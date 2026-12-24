import { z } from 'zod';

export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00.000Z`)), 'Invalid date');

export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Expected YYYY-MM month');

export const isoDateTimeSchema = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date/time');

export const colorSchema = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, 'Expected hex color')
  .default('#0D9568');

export const optionalIsoDate = isoDateTimeSchema.optional().nullable().transform((v) => (v ? new Date(v) : null));
export const optionalDateOnly = dateOnlySchema.optional().nullable().transform((v) => (v ? new Date(`${v}T00:00:00.000Z`) : null));

export const idParam = z.object({ id: z.string().min(1) });
