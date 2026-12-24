import type { Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import { getAnalytics, type AnalyticsRange } from '../services/analyticsService.js';

export const getAnalyticsController = asyncHandler(async (req, res: Response) => {
  const range = typeof req.query.range === 'string' ? req.query.range : '30d';
  const valid: AnalyticsRange[] = ['7d', '30d', '3m', '1y'];
  res.json(
    await getAnalytics(
      getAuth(req).userId,
      valid.includes(range as AnalyticsRange) ? (range as AnalyticsRange) : '30d',
    ),
  );
});
