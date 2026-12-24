import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/notificationsController.js';
import { createNotificationSchema } from '../validators/notifications.js';
import { idParam } from '../validators/common.js';

export const notificationRoutes = Router();
notificationRoutes.use(requireAuth);

notificationRoutes.get('/', controller.listNotifications);
notificationRoutes.post('/read-all', controller.markAllRead);
notificationRoutes.post('/', validate(createNotificationSchema), controller.createNotification);
notificationRoutes.patch('/:id/read', validate(idParam, 'params'), controller.markRead);
notificationRoutes.delete('/:id', validate(idParam, 'params'), controller.deleteNotification);
