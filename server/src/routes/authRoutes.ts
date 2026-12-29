import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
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

const rateMessage = {
  error: { message: 'Too many attempts. Please try again later.', code: 'RATE_LIMITED' },
};

const loginByAccount = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return `${req.ip ?? 'unknown'}:${email}`;
  },
  message: rateMessage,
});

const loginByIp = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: rateMessage,
});

const authByIp = (max: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: rateMessage,
  });

authRoutes.post('/register', authByIp(10), validate(registerSchema), controller.register);
authRoutes.post('/login', loginByIp, loginByAccount, validate(loginSchema), controller.login);
authRoutes.post('/refresh', authByIp(60), validate(refreshSchema), controller.refresh);
authRoutes.post('/logout', authByIp(60), validate(refreshSchema), controller.logout);
authRoutes.get('/me', requireAuth, controller.me);
authRoutes.post('/forgot-password', authByIp(5), validate(forgotPasswordSchema), controller.forgotPassword);
authRoutes.post('/reset-password', authByIp(10), validate(resetPasswordSchema), controller.resetPassword);
authRoutes.post('/change-password', requireAuth, authByIp(10), validate(changePasswordSchema), controller.changePassword);
