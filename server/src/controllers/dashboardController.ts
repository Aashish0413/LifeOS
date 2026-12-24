import type { Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import * as dashboardService from '../services/dashboardService.js';

export const getDashboard = asyncHandler(async (req, res: Response) => {
  const data = await dashboardService.getDashboard(getAuth(req).userId);
  if (!data) throw new AppError(404, 'User not found', 'NOT_FOUND');
  res.json(data);
});
