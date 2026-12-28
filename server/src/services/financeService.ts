import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { logActivity } from '../middleware/activity.js';
import { addUtcMonths, clampPercent, formatDateOnly, monthKey, parseDateOnly, startOfUtcMonth, utcToday } from '../utils/dates.js';
import { buildWorkbook, type SheetSpec } from '../utils/export.js';
import type { z } from 'zod';
import type {
  createAccountSchema,
  createBudgetSchema,
  createExpenseSchema,
  createIncomeSchema,
  financeQuerySchema,
  summaryQuerySchema,
  transactionQuerySchema,
  updateAccountSchema,
  updateBudgetSchema,
  updateExpenseSchema,
  updateIncomeSchema,
} from '../validators/finance.js';

function percentChange(current: number, previous: number): number {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

async function assertAccount(userId: string, accountId: string | null | undefined) {
  if (!accountId) return;
  const account = await prisma.financeAccount.findFirst({ where: { id: accountId, userId } });
  if (!account) throw new AppError(400, 'Account not found', 'INVALID_ACCOUNT');
}

export async function getSummary(userId: string, query: z.infer<typeof summaryQuerySchema>) {
  const currentMonth = query.month ?? monthKey(utcToday());
  const prevMonth = monthKey(addUtcMonths(`${currentMonth}-01`, -1));
  const monthStart = new Date(`${currentMonth}-01T00:00:00.000Z`);
  const monthEnd = addUtcMonths(monthStart, 1);
  const prevStart = new Date(`${prevMonth}-01T00:00:00.000Z`);

  const months = Array.from({ length: 6 }, (_, i) => monthKey(addUtcMonths(monthStart, i - 5)));
  const rangeStart = new Date(`${months[0]}-01T00:00:00.000Z`);

  const [incomes, expenses, prevIncomes, prevExpenses, budget, allIncomes, allExpenses] =
    await Promise.all([
      prisma.income.findMany({
        where: { userId, date: { gte: monthStart, lt: monthEnd } },
        select: { amount: true, category: true },
      }),
      prisma.expense.findMany({
        where: { userId, date: { gte: monthStart, lt: monthEnd } },
        select: { amount: true, category: true },
      }),
      prisma.income.aggregate({
        where: { userId, date: { gte: prevStart, lt: monthStart } },
        _sum: { amount: true },
      }),
      prisma.expense.aggregate({
        where: { userId, date: { gte: prevStart, lt: monthStart } },
        _sum: { amount: true },
      }),
      prisma.budget.findUnique({
        where: { userId_month: { userId, month: currentMonth } },
        include: { categories: true },
      }),
      prisma.income.findMany({
        where: { userId, date: { gte: rangeStart, lt: monthEnd } },
        select: { amount: true, date: true },
      }),
      prisma.expense.findMany({
        where: { userId, date: { gte: rangeStart, lt: monthEnd } },
        select: { amount: true, date: true },
      }),
    ]);

  const totalIncome = incomes.reduce((a, i) => a + i.amount, 0);
  const totalExpenses = expenses.reduce((a, e) => a + e.amount, 0);
  const budgetLimit = budget?.totalLimit ?? 0;

  const monthly = months.map((m) => ({
    month: m,
    income: Math.round(allIncomes.filter((i) => monthKey(i.date) === m).reduce((a, i) => a + i.amount, 0) * 100) / 100,
    expense: Math.round(allExpenses.filter((e) => monthKey(e.date) === m).reduce((a, e) => a + e.amount, 0) * 100) / 100,
  }));

  const categoryMap = new Map<string, number>();
  for (const e of expenses) {
    categoryMap.set(e.category, (categoryMap.get(e.category) ?? 0) + e.amount);
  }
  const categoryExpenses = Array.from(categoryMap.entries())
    .map(([category, amount]) => ({ category, amount: Math.round(amount * 100) / 100 }))
    .sort((a, b) => b.amount - a.amount);

  return {
    totalIncome,
    totalExpenses,
    remainingBalance: totalIncome - totalExpenses,
    budgetLimit,
    budgetRemaining: budgetLimit - totalExpenses,
    incomeChange: percentChange(totalIncome, prevIncomes._sum.amount ?? 0),
    expenseChange: percentChange(totalExpenses, prevExpenses._sum.amount ?? 0),
    monthly,
    categoryExpenses,
  };
}

export async function listAccounts(userId: string) {
  return prisma.financeAccount.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
}

export async function createAccount(userId: string, input: z.infer<typeof createAccountSchema>) {
  const account = await prisma.financeAccount.create({ data: { userId, ...input } });
  await logActivity(userId, 'CREATE_ACCOUNT', 'FinanceAccount', account.id);
  return account;
}

export async function updateAccount(
  userId: string,
  id: string,
  input: z.infer<typeof updateAccountSchema>,
) {
  const existing = await prisma.financeAccount.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError(404, 'Account not found', 'NOT_FOUND');
  return prisma.financeAccount.update({ where: { id }, data: input });
}

export async function deleteAccount(userId: string, id: string) {
  const result = await prisma.financeAccount.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw new AppError(404, 'Account not found', 'NOT_FOUND');
  return { success: true };
}

function dateFilters(from?: string, to?: string) {
  return {
    ...(from ? { gte: parseDateOnly(from) } : {}),
    ...(to ? { lte: parseDateOnly(to) } : {}),
  };
}

export async function listIncomes(userId: string, query: z.infer<typeof financeQuerySchema>) {
  return prisma.income.findMany({
    where: {
      userId,
      ...(query.from || query.to ? { date: dateFilters(query.from, query.to) } : {}),
      ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: { account: true },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
  });
}

export async function createIncome(userId: string, input: z.infer<typeof createIncomeSchema>) {
  await assertAccount(userId, input.accountId);
  const income = await prisma.income.create({
    data: {
      userId,
      accountId: input.accountId ?? null,
      title: input.title,
      category: input.category ?? 'Salary',
      amount: input.amount,
      date: parseDateOnly(input.date),
      description: input.description ?? null,
    },
  });
  await logActivity(userId, 'CREATE_INCOME', 'Income', income.id);
  return income;
}

export async function updateIncome(
  userId: string,
  id: string,
  input: z.infer<typeof updateIncomeSchema>,
) {
  await assertAccount(userId, input.accountId);
  const existing = await prisma.income.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError(404, 'Income not found', 'NOT_FOUND');
  return prisma.income.update({
    where: { id },
    data: {
      ...input,
      date: input.date ? parseDateOnly(input.date) : undefined,
      accountId: input.accountId === undefined ? undefined : input.accountId,
    },
  });
}

export async function deleteIncome(userId: string, id: string) {
  const result = await prisma.income.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw new AppError(404, 'Income not found', 'NOT_FOUND');
  return { success: true };
}

export async function listExpenses(userId: string, query: z.infer<typeof financeQuerySchema>) {
  return prisma.expense.findMany({
    where: {
      userId,
      ...(query.from || query.to ? { date: dateFilters(query.from, query.to) } : {}),
      ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: { account: true },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
  });
}

export async function createExpense(userId: string, input: z.infer<typeof createExpenseSchema>) {
  await assertAccount(userId, input.accountId);
  const expense = await prisma.expense.create({
    data: {
      userId,
      accountId: input.accountId ?? null,
      title: input.title,
      category: input.category ?? 'Other',
      amount: input.amount,
      date: parseDateOnly(input.date),
      paymentMethod: input.paymentMethod ?? 'Cash',
      description: input.description ?? null,
    },
  });
  await logActivity(userId, 'CREATE_EXPENSE', 'Expense', expense.id);
  return expense;
}

export async function updateExpense(
  userId: string,
  id: string,
  input: z.infer<typeof updateExpenseSchema>,
) {
  await assertAccount(userId, input.accountId);
  const existing = await prisma.expense.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError(404, 'Expense not found', 'NOT_FOUND');
  return prisma.expense.update({
    where: { id },
    data: {
      ...input,
      date: input.date ? parseDateOnly(input.date) : undefined,
    },
  });
}

export async function deleteExpense(userId: string, id: string) {
  const result = await prisma.expense.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw new AppError(404, 'Expense not found', 'NOT_FOUND');
  return { success: true };
}

export interface UnifiedTransaction {
  id: string;
  type: 'INCOME' | 'EXPENSE';
  title: string;
  category: string;
  amount: number;
  date: string | null;
  paymentMethod?: string;
  accountName?: string | null;
  description?: string | null;
}

export async function listTransactions(
  userId: string,
  query: z.infer<typeof transactionQuerySchema>,
): Promise<UnifiedTransaction[]> {
  const [incomes, expenses] = await Promise.all([
    (!query.type || query.type === 'INCOME')
      ? prisma.income.findMany({
          where: {
            userId,
            ...(query.from || query.to ? { date: dateFilters(query.from, query.to) } : {}),
            ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
            ...(query.search
              ? { title: { contains: query.search, mode: 'insensitive' } }
              : {}),
          },
          include: { account: true },
        })
      : Promise.resolve([]),
    (!query.type || query.type === 'EXPENSE')
      ? prisma.expense.findMany({
          where: {
            userId,
            ...(query.from || query.to ? { date: dateFilters(query.from, query.to) } : {}),
            ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
            ...(query.search
              ? {
                  OR: [
                    { title: { contains: query.search, mode: 'insensitive' } },
                    { description: { contains: query.search, mode: 'insensitive' } },
                  ],
                }
              : {}),
          },
          include: { account: true },
        })
      : Promise.resolve([]),
  ]);

  const items: UnifiedTransaction[] = [
    ...incomes.map((i) => ({
      id: i.id,
      type: 'INCOME' as const,
      title: i.title,
      category: i.category,
      amount: i.amount,
      date: formatDateOnly(i.date),
      accountName: i.account?.name ?? null,
      description: i.description,
    })),
    ...expenses.map((e) => ({
      id: e.id,
      type: 'EXPENSE' as const,
      title: e.title,
      category: e.category,
      amount: e.amount,
      date: formatDateOnly(e.date),
      paymentMethod: e.paymentMethod,
      accountName: e.account?.name ?? null,
      description: e.description,
    })),
  ];

  return items.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

export async function listBudgets(userId: string, month?: string) {
  return prisma.budget.findMany({
    where: { userId, ...(month ? { month } : {}) },
    include: { categories: true },
    orderBy: { month: 'desc' },
  });
}

export async function createBudget(userId: string, input: z.infer<typeof createBudgetSchema>) {
  const budget = await prisma.budget.upsert({
    where: { userId_month: { userId, month: input.month } },
    update: {
      totalLimit: input.totalLimit,
      categories: {
        deleteMany: {},
        create: input.categories ?? [],
      },
    },
    create: {
      userId,
      month: input.month,
      totalLimit: input.totalLimit,
      categories: input.categories?.length ? { create: input.categories } : undefined,
    },
    include: { categories: true },
  });
  await logActivity(userId, 'SAVE_BUDGET', 'Budget', budget.id);
  return budget;
}

export async function updateBudget(
  userId: string,
  id: string,
  input: z.infer<typeof updateBudgetSchema>,
) {
  const existing = await prisma.budget.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError(404, 'Budget not found', 'NOT_FOUND');
  return prisma.budget.update({
    where: { id },
    data: {
      ...(input.totalLimit !== undefined ? { totalLimit: input.totalLimit } : {}),
      ...(input.categories !== undefined
        ? { categories: { deleteMany: {}, create: input.categories } }
        : {}),
    },
    include: { categories: true },
  });
}

export async function deleteBudget(userId: string, id: string) {
  const result = await prisma.budget.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw new AppError(404, 'Budget not found', 'NOT_FOUND');
  return { success: true };
}

export async function getFinanceAnalytics(userId: string) {
  const [incomes, expenses, budgets] = await Promise.all([
    prisma.income.findMany({ where: { userId } }),
    prisma.expense.findMany({ where: { userId } }),
    prisma.budget.findMany({ where: { userId }, include: { categories: true }, orderBy: { month: 'desc' } }),
  ]);

  const currentMonth = monthKey(utcToday());
  const categoryMap = new Map<string, number>();
  for (const e of expenses) {
    categoryMap.set(e.category, (categoryMap.get(e.category) ?? 0) + e.amount);
  }

  const monthStart = startOfUtcMonth(utcToday());
  const monthKeys = Array.from({ length: 6 }, (_, i) => monthKey(addUtcMonths(monthStart, i - 5)));
  const monthly = monthKeys.map((m) => ({
    month: m,
    income: incomes.filter((i) => monthKey(i.date) === m).reduce((a, i) => a + i.amount, 0),
    expense: expenses.filter((e) => monthKey(e.date) === m).reduce((a, e) => a + e.amount, 0),
  }));

  const activeBudget = budgets.find((b) => b.month === currentMonth) ?? budgets[0];
  const budgetProgress = (activeBudget?.categories ?? []).map((c) => {
    const spent = expenses
      .filter((e) => monthKey(e.date) === (activeBudget?.month ?? currentMonth) && e.category === c.category)
      .reduce((a, e) => a + e.amount, 0);
    return {
      category: c.category,
      limit: c.limit,
      spent,
      percent: clampPercent(c.limit ? (spent / c.limit) * 100 : 0),
    };
  });

  return {
    categoryExpenses: Array.from(categoryMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount),
    monthly,
    budgetProgress,
    totalBudgetLimit: activeBudget?.totalLimit ?? 0,
    totalSpentInBudgetMonth: activeBudget
      ? expenses.filter((e) => monthKey(e.date) === activeBudget.month).reduce((a, e) => a + e.amount, 0)
      : 0,
  };
}

export async function buildTransactionsWorkbook(userId: string) {
  const transactions = await listTransactions(userId, {});
  const sheets: SheetSpec[] = [
    {
      name: 'Transactions',
      rows: transactions.map((t) => ({
        Date: t.date ?? '',
        Type: t.type,
        Title: t.title,
        Category: t.category,
        Amount: t.amount,
        'Payment Method': t.paymentMethod ?? '',
        Account: t.accountName ?? '',
        Description: t.description ?? '',
      })),
    },
  ];
  return buildWorkbook(sheets);
}
