import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/scheduleController.js';
import {
  createEventCategorySchema,
  createEventSchema,
  eventQuerySchema,
  updateEventSchema,
} from '../validators/schedule.js';
import { idParam } from '../validators/common.js';

export const scheduleRoutes = Router();
scheduleRoutes.use(requireAuth);

scheduleRoutes.get('/categories', controller.listCategories);
scheduleRoutes.post('/categories', validate(createEventCategorySchema), controller.createCategory);
scheduleRoutes.delete('/categories/:id', validate(idParam, 'params'), controller.deleteCategory);

scheduleRoutes.get('/events', validate(eventQuerySchema, 'query'), controller.listEvents);
scheduleRoutes.post('/events', validate(createEventSchema), controller.createEvent);
scheduleRoutes.get('/events/:id', validate(idParam, 'params'), controller.getEvent);
scheduleRoutes.patch('/events/:id', validate(idParam, 'params'), validate(updateEventSchema), controller.updateEvent);
scheduleRoutes.delete('/events/:id', validate(idParam, 'params'), controller.deleteEvent);
