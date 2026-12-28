import { z } from 'zod';

export const SEARCH_TYPES = [
  'task',
  'note',
  'event',
  'goal',
  'milestone',
  'routine',
  'income',
  'expense',
  'taskCategory',
  'noteFolder',
  'account',
] as const;

export type SearchType = (typeof SEARCH_TYPES)[number];

const typeSet = new Set<string>(SEARCH_TYPES);

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(100),
  limit: z.coerce.number().int().min(1).max(20).optional(),
  types: z
    .string()
    .max(200)
    .optional()
    .transform((raw, ctx) => {
      if (!raw || !raw.trim()) return undefined;
      const parts = [...new Set(raw.split(',').map((t) => t.trim()).filter(Boolean))];
      const invalid = parts.filter((t) => !typeSet.has(t));
      if (invalid.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Unknown search types: ${invalid.join(', ')}`,
        });
        return z.NEVER;
      }
      return parts.sort() as SearchType[];
    }),
});
