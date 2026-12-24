import { z } from 'zod';

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  bio: z.string().trim().max(1000).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  avatarUrl: z.string().trim().max(1000).nullable().optional(),
});
