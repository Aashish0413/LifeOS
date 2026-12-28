import bcrypt from 'bcryptjs';
import type { Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { logActivity } from '../middleware/activity.js';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import {
  createSession,
  hashToken,
  rotateRefreshToken,
  signPasswordResetToken,
  verifyPasswordResetToken,
  type SessionMeta,
} from '../utils/tokens.js';
import { loginSchema, registerSchema, resetPasswordSchema, changePasswordSchema } from '../validators/auth.js';
import type { z } from 'zod';

export const REFRESH_COOKIE = 'lifeos_refresh';

export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, { path: '/', httpOnly: true, sameSite: 'lax' });
}

export function publicUser(user: { id: string; email: string; role: string }) {
  return { id: user.id, email: user.email, role: user.role };
}

export async function register(input: z.infer<typeof registerSchema>, meta: SessionMeta = {}) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError(409, 'An account with this email already exists', 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      profile: { create: { fullName: input.fullName } },
      setting: { create: {} },
    },
    select: { id: true, email: true, role: true },
  });

  logActivity(user.id, 'REGISTER', 'User', user.id);
  return createSession(user.id, user.email, user.role, false, meta);
}

export async function login(input: z.infer<typeof loginSchema>, meta: SessionMeta = {}) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, email: true, role: true, isActive: true, passwordHash: true },
  });
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }
  if (!user.isActive) {
    throw new AppError(403, 'Account is disabled', 'ACCOUNT_DISABLED');
  }

  logActivity(user.id, 'LOGIN', 'User', user.id);
  return createSession(user.id, user.email, user.role, input.rememberMe ?? false, meta);
}

export async function refreshSession(token: string | undefined, meta: SessionMeta = {}) {
  if (!token) {
    throw new AppError(401, 'Refresh token required', 'MISSING_REFRESH_TOKEN');
  }
  return rotateRefreshToken(token, meta);
}

export async function logout(token: string | undefined): Promise<void> {
  if (!token) return;
  const hash = hashToken(token);
  await prisma.session.updateMany({
    where: { refreshTokenHash: hash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      role: true,
      profile: true,
      setting: true,
    },
  });
  if (!user) throw new AppError(404, 'User not found', 'NOT_FOUND');
  const { id, email, role, profile, setting } = user;
  return { user: { id, email, role, profile, setting } };
}

export async function forgotPassword(email: string) {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  const resetToken = user ? signPasswordResetToken(user.id) : undefined;
  return { success: true, ...(resetToken ? { resetToken } : {}) };
}

export async function resetPassword(input: z.infer<typeof resetPasswordSchema>) {
  const payload = verifyPasswordResetToken(input.token);
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user) throw new AppError(404, 'User not found', 'NOT_FOUND');

  const passwordHash = await bcrypt.hash(input.password, 10);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
  logActivity(user.id, 'RESET_PASSWORD', 'User', user.id);
  return { success: true };
}

export async function changePassword(userId: string, input: z.infer<typeof changePasswordSchema>) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError(404, 'User not found', 'NOT_FOUND');
  if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
    throw new AppError(400, 'Current password is incorrect', 'INVALID_PASSWORD');
  }
  const passwordHash = await bcrypt.hash(input.newPassword, 10);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  logActivity(userId, 'CHANGE_PASSWORD', 'User', userId);
  return { success: true };
}
