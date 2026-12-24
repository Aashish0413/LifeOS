import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/financeController.js';
import {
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
import { idParam } from '../validators/common.js';

export const financeRoutes = Router();
financeRoutes.use(requireAuth);

financeRoutes.get('/summary', validate(summaryQuerySchema, 'query'), controller.getSummary);
financeRoutes.get('/analytics', controller.getAnalytics);
financeRoutes.get('/export/xlsx', controller.exportXlsx);
financeRoutes.get('/transactions', validate(transactionQuerySchema, 'query'), controller.listTransactions);

financeRoutes.get('/accounts', controller.listAccounts);
financeRoutes.post('/accounts', validate(createAccountSchema), controller.createAccount);
financeRoutes.patch('/accounts/:id', validate(idParam, 'params'), validate(updateAccountSchema), controller.updateAccount);
financeRoutes.delete('/accounts/:id', validate(idParam, 'params'), controller.deleteAccount);

financeRoutes.get('/incomes', validate(financeQuerySchema, 'query'), controller.listIncomes);
financeRoutes.post('/incomes', validate(createIncomeSchema), controller.createIncome);
financeRoutes.patch('/incomes/:id', validate(idParam, 'params'), validate(updateIncomeSchema), controller.updateIncome);
financeRoutes.delete('/incomes/:id', validate(idParam, 'params'), controller.deleteIncome);

financeRoutes.get('/expenses', validate(financeQuerySchema, 'query'), controller.listExpenses);
financeRoutes.post('/expenses', validate(createExpenseSchema), controller.createExpense);
financeRoutes.patch('/expenses/:id', validate(idParam, 'params'), validate(updateExpenseSchema), controller.updateExpense);
financeRoutes.delete('/expenses/:id', validate(idParam, 'params'), controller.deleteExpense);

financeRoutes.get('/budgets', controller.listBudgets);
financeRoutes.post('/budgets', validate(createBudgetSchema), controller.createBudget);
financeRoutes.patch('/budgets/:id', validate(idParam, 'params'), validate(updateBudgetSchema), controller.updateBudget);
financeRoutes.delete('/budgets/:id', validate(idParam, 'params'), controller.deleteBudget);
