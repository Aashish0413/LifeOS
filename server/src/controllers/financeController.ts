import type { Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import { workbookToBuffer } from '../utils/export.js';
import * as service from '../services/financeService.js';

export const getSummary = asyncHandler(async (req, res: Response) => {
  res.json(await service.getSummary(getAuth(req).userId, req.query as never));
});
export const listAccounts = asyncHandler(async (req, res: Response) => {
  res.json(await service.listAccounts(getAuth(req).userId));
});
export const createAccount = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createAccount(getAuth(req).userId, req.body));
});
export const updateAccount = asyncHandler(async (req, res: Response) => {
  res.json(await service.updateAccount(getAuth(req).userId, req.params.id, req.body));
});
export const deleteAccount = asyncHandler(async (req, res: Response) => {
  res.json(await service.deleteAccount(getAuth(req).userId, req.params.id));
});
export const listIncomes = asyncHandler(async (req, res: Response) => {
  res.json(await service.listIncomes(getAuth(req).userId, req.query as never));
});
export const createIncome = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createIncome(getAuth(req).userId, req.body));
});
export const updateIncome = asyncHandler(async (req, res: Response) => {
  res.json(await service.updateIncome(getAuth(req).userId, req.params.id, req.body));
});
export const deleteIncome = asyncHandler(async (req, res: Response) => {
  res.json(await service.deleteIncome(getAuth(req).userId, req.params.id));
});
export const listExpenses = asyncHandler(async (req, res: Response) => {
  res.json(await service.listExpenses(getAuth(req).userId, req.query as never));
});
export const createExpense = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createExpense(getAuth(req).userId, req.body));
});
export const updateExpense = asyncHandler(async (req, res: Response) => {
  res.json(await service.updateExpense(getAuth(req).userId, req.params.id, req.body));
});
export const deleteExpense = asyncHandler(async (req, res: Response) => {
  res.json(await service.deleteExpense(getAuth(req).userId, req.params.id));
});
export const listTransactions = asyncHandler(async (req, res: Response) => {
  res.json(await service.listTransactions(getAuth(req).userId, req.query as never));
});
export const listBudgets = asyncHandler(async (req, res: Response) => {
  const month = typeof req.query.month === 'string' ? req.query.month : undefined;
  res.json(await service.listBudgets(getAuth(req).userId, month));
});
export const createBudget = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createBudget(getAuth(req).userId, req.body));
});
export const updateBudget = asyncHandler(async (req, res: Response) => {
  res.json(await service.updateBudget(getAuth(req).userId, req.params.id, req.body));
});
export const deleteBudget = asyncHandler(async (req, res: Response) => {
  res.json(await service.deleteBudget(getAuth(req).userId, req.params.id));
});
export const getAnalytics = asyncHandler(async (req, res: Response) => {
  res.json(await service.getFinanceAnalytics(getAuth(req).userId));
});
export const exportXlsx = asyncHandler(async (req, res: Response) => {
  const workbook = await service.buildTransactionsWorkbook(getAuth(req).userId);
  const buffer = await workbookToBuffer(workbook);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader('Content-Disposition', 'attachment; filename="lifeos-transactions.xlsx"');
  res.send(buffer);
});
