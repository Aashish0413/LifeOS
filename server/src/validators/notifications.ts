import { z } from 'zod';

export const createNotificationSchema = z.object({
  title: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(2000),
  type: z.string().trim().max(40).default('INFO'),
  link: z.string().trim().max(500).nullable().optional(),
});
