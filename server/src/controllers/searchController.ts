import type { Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import * as searchService from '../services/searchService.js';
import type { searchQuerySchema } from '../validators/search.js';
import type { z } from 'zod';

export const globalSearch = asyncHandler(async (req, res: Response) => {
  const data = await searchService.globalSearch(
    getAuth(req).userId,
    req.query as unknown as z.infer<typeof searchQuerySchema>,
  );
  res.json(data);
});
