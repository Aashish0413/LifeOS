import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { invalidateSessionCache } from '../middleware/authCache.js';

interface TokenPayload {
  sub: string;
  email?: string;
  sid: string;
  type: 'access' | 'refresh';
  tokenVersion: number;
  jti?: string;
}

export const ACCESS_COOKIE = 'lifeos_access';
export const REFRESH_COOKIE = 'lifeos_refresh';
export const ACCESS_TTL_MS = 15 * 60 * 1000;
export const REFRESH_TTL_DAYS = 30;
export const SESSION_TTL_DAYS = 1;

export function signAccessToken(userId: string, email: string, tokenVersion: number, sid: string): string {
  const payload: TokenPayload = { sub: userId, email, sid, type: 'access', tokenVersion };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
}

export function signRefreshToken(userId: string, tokenVersion: number, rememberMe: boolean, sid: string): string {
  const payload: TokenPayload = {
    sub: userId,
    sid,
    type: 'refresh',
    tokenVersion,
    jti: crypto.randomUUID(),
  };
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: rememberMe ? `${REFRESH_TTL_DAYS}d` : '1d',
  });
}

export function generateResetToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function verifyAccessToken(token: string): TokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as TokenPayload;
    if (
      decoded.type !== 'access' ||
      !decoded.sub ||
      !decoded.sid ||
      typeof decoded.tokenVersion !== 'number'
    ) {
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
    if (
      decoded.type !== 'refresh' ||
      !decoded.sub ||
      !decoded.sid ||
      typeof decoded.tokenVersion !== 'number'
    ) {
      throw new AppError(401, 'Invalid refresh token', 'INVALID_TOKEN');
    }
    return decoded;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(401, 'Invalid or expired refresh token', 'INVALID_TOKEN');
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
  rememberMe: boolean;
}

export async function createSession(
  userId: string,
  email: string,
  tokenVersion: number,
  rememberMe = false,
  meta: SessionMeta = {},
): Promise<TokenBundle> {
  const sid = crypto.randomUUID();
  const accessToken = signAccessToken(userId, email, tokenVersion, sid);
  const refreshToken = signRefreshToken(userId, tokenVersion, rememberMe, sid);
  const expiresAt = new Date(
    Date.now() + (rememberMe ? REFRESH_TTL_DAYS : SESSION_TTL_DAYS) * 24 * 60 * 60 * 1000,
  );

  const session = await prisma.session.create({
    data: {
      id: sid,
      userId,
      refreshTokenHash: hashToken(refreshToken),
      rememberMe,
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

  return { accessToken, refreshToken, user: session.user, rememberMe };
}

export async function rotateRefreshToken(
  token: string,
  meta: SessionMeta = {},
): Promise<TokenBundle> {
  const payload = verifyRefreshToken(token);
  const tokenHash = hashToken(token);

  const session = await prisma.session.findUnique({ where: { refreshTokenHash: tokenHash } });
  if (!session || session.revokedAt || session.expiresAt < new Date() || session.id !== payload.sid) {
    if (session) {
      await prisma.session.updateMany({
        where: { userId: session.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    throw new AppError(401, 'Refresh session expired or revoked', 'SESSION_EXPIRED');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, role: true, isActive: true, tokenVersion: true },
  });
  if (!user || !user.isActive || user.tokenVersion !== payload.tokenVersion) {
    await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
    throw new AppError(401, 'Refresh session expired or revoked', 'SESSION_EXPIRED');
  }

  await prisma.session.update({
    where: { id: session.id },
    data: { revokedAt: new Date() },
  });
  invalidateSessionCache(session.id);

  return createSession(user.id, user.email, user.tokenVersion, session.rememberMe, meta);
}
