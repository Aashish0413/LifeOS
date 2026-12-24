import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/routinesController.js';
import {
  createRoutineSchema,
  routineQuerySchema,
  toggleActiveSchema,
  toggleDateSchema,
  updateRoutineSchema,
} from '../validators/routines.js';
import { idParam } from '../validators/common.js';

export const routineRoutes = Router();
routineRoutes.use(requireAuth);

routineRoutes.get('/stats', controller.getStats);
routineRoutes.get('/', validate(routineQuerySchema, 'query'), controller.listRoutines);
routineRoutes.post('/', validate(createRoutineSchema), controller.createRoutine);
routineRoutes.get('/:id', validate(idParam, 'params'), controller.getRoutine);
routineRoutes.patch('/:id', validate(idParam, 'params'), validate(updateRoutineSchema), controller.updateRoutine);
routineRoutes.delete('/:id', validate(idParam, 'params'), controller.deleteRoutine);
routineRoutes.post('/:id/toggle-date', validate(idParam, 'params'), validate(toggleDateSchema), controller.toggleDate);
routineRoutes.patch('/:id/toggle', validate(idParam, 'params'), validate(toggleActiveSchema), controller.toggleActive);
