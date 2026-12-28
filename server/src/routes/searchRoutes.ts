import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAuth, getAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { searchQuerySchema } from '../validators/search.js';
import * as controller from '../controllers/searchController.js';

export const searchRoutes = Router();
searchRoutes.use(requireAuth);
searchRoutes.use(
  rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => getAuth(req).userId,
    message: { error: { message: 'Too many search requests, please try again later', code: 'RATE_LIMITED' } },
  }),
);
searchRoutes.get('/', validate(searchQuerySchema, 'query'), controller.globalSearch);
