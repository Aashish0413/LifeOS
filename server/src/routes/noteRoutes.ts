import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/notesController.js';
import {
  createFolderSchema,
  createNoteSchema,
  noteQuerySchema,
  updateFolderSchema,
  updateNoteSchema,
} from '../validators/notes.js';
import { idParam } from '../validators/common.js';

export const noteRoutes = Router();
noteRoutes.use(requireAuth);

noteRoutes.get('/folders', controller.listFolders);
noteRoutes.post('/folders', validate(createFolderSchema), controller.createFolder);
noteRoutes.patch('/folders/:id', validate(idParam, 'params'), validate(updateFolderSchema), controller.updateFolder);
noteRoutes.delete('/folders/:id', validate(idParam, 'params'), controller.deleteFolder);

noteRoutes.get('/', validate(noteQuerySchema, 'query'), controller.listNotes);
noteRoutes.post('/', validate(createNoteSchema), controller.createNote);
noteRoutes.get('/:id', validate(idParam, 'params'), controller.getNote);
noteRoutes.patch('/:id', validate(idParam, 'params'), validate(updateNoteSchema), controller.updateNote);
noteRoutes.delete('/:id', validate(idParam, 'params'), controller.deleteNote);
