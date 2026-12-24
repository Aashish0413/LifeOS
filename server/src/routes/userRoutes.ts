import { Router, type RequestHandler } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { upload } from '../config/upload.js';
import * as controller from '../controllers/userController.js';
import { updateProfileSchema } from '../validators/users.js';

export const userRoutes = Router();
userRoutes.use(requireAuth);

userRoutes.get('/profile', controller.getProfile);
userRoutes.patch('/profile', validate(updateProfileSchema), controller.updateProfile);
userRoutes.post(
  '/avatar',
  upload.any() as RequestHandler,
  ((req, _res, next) => {
    const files = req.files as Express.Multer.File[] | undefined;
    if (files?.length) req.file = files[0];
    next();
  }) as RequestHandler,
  controller.uploadAvatar,
);
