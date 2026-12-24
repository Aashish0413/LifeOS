import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/goalsController.js';
import {
  addProgressSchema,
  createGoalSchema,
  createMilestoneSchema,
  goalQuerySchema,
  updateGoalSchema,
  updateMilestoneSchema,
} from '../validators/goals.js';
import { idParam } from '../validators/common.js';
import { z } from 'zod';

export const goalRoutes = Router();
goalRoutes.use(requireAuth);

const milestoneParams = idParam.extend({ mid: z.string().min(1) });

goalRoutes.get('/stats', controller.getStats);
goalRoutes.get('/', validate(goalQuerySchema, 'query'), controller.listGoals);
goalRoutes.post('/', validate(createGoalSchema), controller.createGoal);
goalRoutes.get('/:id', validate(idParam, 'params'), controller.getGoal);
goalRoutes.patch('/:id', validate(idParam, 'params'), validate(updateGoalSchema), controller.updateGoal);
goalRoutes.delete('/:id', validate(idParam, 'params'), controller.deleteGoal);
goalRoutes.post('/:id/progress', validate(idParam, 'params'), validate(addProgressSchema), controller.addProgress);
goalRoutes.post('/:id/milestones', validate(idParam, 'params'), validate(createMilestoneSchema), controller.createMilestone);
goalRoutes.patch(
  '/:id/milestones/:mid',
  validate(milestoneParams, 'params'),
  validate(updateMilestoneSchema),
  controller.updateMilestone,
);
goalRoutes.delete('/:id/milestones/:mid', validate(milestoneParams, 'params'), controller.deleteMilestone);
