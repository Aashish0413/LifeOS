import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';

interface TokenPayload {
  sub: string;
  email?: string;
  type: 'access' | 'refresh' | 'password-reset';
  jti?: string;
  purpose?: string;
}

export function signAccessToken(userId: string, email: string, longLived = false): string {
  const payload: TokenPayload = { sub: userId, email, type: 'access' };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: longLived ? '7d' : '15m' });
}

export function signRefreshToken(userId: string): string {
  const payload: TokenPayload = { sub: userId, type: 'refresh', jti: crypto.randomUUID() };
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: '30d' });
}

export function signPasswordResetToken(userId: string): string {
  const payload: TokenPayload = {
    sub: userId,
    type: 'password-reset',
    purpose: 'password-reset',
    jti: crypto.randomUUID(),
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '1h' });
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function verifyAccessToken(token: string): TokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as TokenPayload;
    if (decoded.type !== 'access' || !decoded.sub) {
      throw new AppError(401, 'Invalid access token', 'INVALID_TOKEN');
    }
    return decoded;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(401, 'Invalid or expired access token', 'INVALID_TOKEN');
  }
}

export function verifyRefreshToken(token: string): TokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as TokenPayload;
    if (decoded.type !== 'refresh' || !decoded.sub) {
      throw new AppError(401, 'Invalid refresh token', 'INVALID_TOKEN');
    }
    return decoded;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(401, 'Invalid or expired refresh token', 'INVALID_TOKEN');
  }
}

export function verifyPasswordResetToken(token: string): TokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as TokenPayload;
    if (decoded.type !== 'password-reset' || decoded.purpose !== 'password-reset' || !decoded.sub) {
      throw new AppError(400, 'Invalid reset token', 'INVALID_RESET_TOKEN');
    }
    return decoded;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(400, 'Invalid or expired reset token', 'INVALID_RESET_TOKEN');
  }
}

export interface SessionMeta {
  userAgent?: string | null;
  ipAddress?: string | null;
}

export interface TokenBundle {
  accessToken: string;
  refreshToken: string;
  user: Prisma.UserGetPayload<{
    select: { id: true; email: true; role: true; profile: true; setting: true };
  }>;
}

export async function createSession(
  userId: string,
  email: string,
  _role: string,
  longLived = false,
  meta: SessionMeta = {},
): Promise<TokenBundle> {
  const accessToken = signAccessToken(userId, email, longLived);
  const refreshToken = signRefreshToken(userId);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const session = await prisma.session.create({
    data: {
      userId,
      refreshTokenHash: hashToken(refreshToken),
      expiresAt,
      userAgent: meta.userAgent ?? null,
      ipAddress: meta.ipAddress ?? null,
    },
    select: {
      user: {
        select: { id: true, email: true, role: true, profile: true, setting: true },
      },
    },
  });

  return { accessToken, refreshToken, user: session.user };
}

export async function rotateRefreshToken(
  token: string,
  meta: SessionMeta = {},
): Promise<TokenBundle> {
  const payload = verifyRefreshToken(token);
  const tokenHash = hashToken(token);

  const session = await prisma.session.findUnique({ where: { refreshTokenHash: tokenHash } });
  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    throw new AppError(401, 'Refresh session expired or revoked', 'SESSION_EXPIRED');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, role: true, isActive: true },
  });
  if (!user || !user.isActive) {
    throw new AppError(401, 'User account unavailable', 'USER_INACTIVE');
  }

  await prisma.session.update({
    where: { id: session.id },
    data: { revokedAt: new Date() },
  });

  return createSession(user.id, user.email, user.role, false, meta);
}
