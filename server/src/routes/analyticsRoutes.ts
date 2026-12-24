import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import * as controller from '../controllers/analyticsController.js';

export const analyticsRoutes = Router();
analyticsRoutes.use(requireAuth);
analyticsRoutes.get('/', controller.getAnalyticsController);
