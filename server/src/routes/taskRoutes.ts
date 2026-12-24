import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/tasksController.js';
import {
  createSubtaskSchema,
  createTaskCategorySchema,
  createTaskSchema,
  taskQuerySchema,
  updateSubtaskSchema,
  updateTaskSchema,
} from '../validators/tasks.js';
import { idParam } from '../validators/common.js';
import { z } from 'zod';

export const taskRoutes = Router();
taskRoutes.use(requireAuth);

taskRoutes.get('/stats', controller.getStats);
taskRoutes.get('/categories', controller.listCategories);
taskRoutes.post('/categories', validate(createTaskCategorySchema), controller.createCategory);

const subtaskParams = idParam.extend({ subtaskId: z.string().min(1) });

taskRoutes.get('/', validate(taskQuerySchema, 'query'), controller.listTasks);
taskRoutes.post('/', validate(createTaskSchema), controller.createTask);
taskRoutes.get('/:id', validate(idParam, 'params'), controller.getTask);
taskRoutes.patch('/:id', validate(idParam, 'params'), validate(updateTaskSchema), controller.updateTask);
taskRoutes.delete('/:id', validate(idParam, 'params'), controller.deleteTask);
taskRoutes.post('/:id/subtasks', validate(idParam, 'params'), validate(createSubtaskSchema), controller.createSubtask);
taskRoutes.patch(
  '/:id/subtasks/:subtaskId',
  validate(subtaskParams, 'params'),
  validate(updateSubtaskSchema),
  controller.updateSubtask,
);
