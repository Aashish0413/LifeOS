import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/settingsController.js';
import {
  exportQuerySchema,
  restoreSchema,
  updateSettingsSchema,
} from '../validators/settings.js';
import { changePasswordSchema } from '../validators/auth.js';

export const settingsRoutes = Router();
settingsRoutes.use(requireAuth);

settingsRoutes.get('/', controller.getSettings);
settingsRoutes.patch('/', validate(updateSettingsSchema), controller.updateSettings);
settingsRoutes.post('/change-password', validate(changePasswordSchema), controller.changePassword);
settingsRoutes.get('/sessions', controller.getSessions);
settingsRoutes.post('/logout-all', controller.logoutAll);
settingsRoutes.get('/export', validate(exportQuerySchema, 'query'), controller.exportData);
settingsRoutes.post('/restore', validate(restoreSchema), controller.restore);
settingsRoutes.get('/activity', controller.getActivity);
