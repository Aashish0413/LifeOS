import { AccountType } from '@prisma/client';
import { z } from 'zod';
import { dateOnlySchema, monthSchema } from './common.js';

export const createAccountSchema = z.object({
  name: z.string().trim().min(1).max(120),
  type: z.nativeEnum(AccountType).optional(),
  balance: z.coerce.number().optional(),
  currency: z.string().trim().min(3).max(10).optional(),
});

export const updateAccountSchema = createAccountSchema.partial();

export const createIncomeSchema = z.object({
  accountId: z.string().min(1).nullable().optional(),
  title: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100).optional(),
  amount: z.coerce.number().positive(),
  date: dateOnlySchema,
  description: z.string().trim().max(2000).nullable().optional(),
});

export const updateIncomeSchema = createIncomeSchema.partial();

export const createExpenseSchema = z.object({
  accountId: z.string().min(1).nullable().optional(),
  title: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100).optional(),
  amount: z.coerce.number().positive(),
  date: dateOnlySchema,
  paymentMethod: z.string().trim().min(1).max(60).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
});

export const updateExpenseSchema = createExpenseSchema.partial();

export const financeQuerySchema = z.object({
  search: z.string().trim().optional(),
  category: z.string().trim().optional(),
  from: dateOnlySchema.optional(),
  to: dateOnlySchema.optional(),
});

export const transactionQuerySchema = financeQuerySchema.extend({
  type: z.enum(['INCOME', 'EXPENSE']).optional(),
});

export const summaryQuerySchema = z.object({
  month: monthSchema.optional(),
});

export const createBudgetSchema = z.object({
  month: monthSchema,
  totalLimit: z.coerce.number().positive(),
  categories: z
    .array(
      z.object({
        category: z.string().trim().min(1).max(100),
        limit: z.coerce.number().positive(),
      }),
    )
    .max(50)
    .optional(),
});

export const updateBudgetSchema = z.object({
  totalLimit: z.coerce.number().positive().optional(),
  categories: z
    .array(
      z.object({
        category: z.string().trim().min(1).max(100),
        limit: z.coerce.number().positive(),
      }),
    )
    .max(50)
    .optional(),
});
