import { Router, type RequestHandler } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { upload } from '../config/upload.js';
import * as controller from '../controllers/uploadsController.js';

export const uploadRoutes = Router();
uploadRoutes.use(requireAuth);
uploadRoutes.post('/', upload.single('file') as RequestHandler, controller.uploadFile);
