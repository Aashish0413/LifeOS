import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import * as controller from '../controllers/authController.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/auth.js';

export const authRoutes = Router();

authRoutes.post('/register', validate(registerSchema), controller.register);
authRoutes.post('/login', validate(loginSchema), controller.login);
authRoutes.post('/refresh', validate(refreshSchema), controller.refresh);
authRoutes.post('/logout', validate(refreshSchema), controller.logout);
authRoutes.get('/me', requireAuth, controller.me);
authRoutes.post('/forgot-password', validate(forgotPasswordSchema), controller.forgotPassword);
authRoutes.post('/reset-password', validate(resetPasswordSchema), controller.resetPassword);
authRoutes.post('/change-password', requireAuth, validate(changePasswordSchema), controller.changePassword);
