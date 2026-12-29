import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { prisma } from '../config/prisma.js';
import { AppError } from './errorHandler.js';
import { ACCESS_COOKIE, verifyAccessToken } from '../utils/tokens.js';
import {
  deleteAuthCache,
  getAuthCache,
  invalidateSessionCache,
  invalidateUserCache,
  setAuthCache,
} from './authCache.js';

export { invalidateSessionCache, invalidateUserCache };

export interface AuthContext {
  userId: string;
  email: string;
  role: string;
  tokenVersion: number;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header) {
    const match = /^Bearer\s+(.+)$/i.exec(header.trim());
    if (match) return match[1];
  }
  const cookies = req.cookies as Record<string, string> | undefined;
  return cookies?.[ACCESS_COOKIE] ?? null;
}

const USER_CACHE_TTL_MS = 10_000;

async function resolveAuth(req: Request): Promise<AuthContext | null> {
  const token = extractToken(req);
  if (!token) return null;
  const payload = verifyAccessToken(token);
  const cacheKey = `${payload.sub}:${payload.sid}`;
  const cached = getAuthCache<AuthContext>(cacheKey);
  if (cached) {
    if (cached.tokenVersion !== payload.tokenVersion) {
      deleteAuthCache(cacheKey);
    } else {
      return cached;
    }
  }

  const session = await prisma.session.findFirst({
    where: {
      id: payload.sid,
      userId: payload.sub,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: {
      user: {
        select: { id: true, email: true, role: true, isActive: true, tokenVersion: true },
      },
    },
  });
  const user = session?.user;
  if (!user || !user.isActive || user.tokenVersion !== payload.tokenVersion) {
    deleteAuthCache(cacheKey);
    throw new AppError(401, 'Session expired', 'SESSION_EXPIRED');
  }
  const value: AuthContext = {
    userId: user.id,
    email: user.email,
    role: user.role,
    tokenVersion: user.tokenVersion,
    sessionId: payload.sid,
  };
  setAuthCache(cacheKey, value, USER_CACHE_TTL_MS);
  return value;
}

export const requireAuth: RequestHandler = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const auth = await resolveAuth(req);
    if (!auth) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    req.auth = auth;
    next();
  } catch (err) {
    next(err);
  }
};

export const optionalAuth: RequestHandler = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const auth = await resolveAuth(req);
    if (auth) req.auth = auth;
    next();
  } catch (err) {
    next(err);
  }
};

export function getAuth(req: Request): AuthContext {
  if (!req.auth) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.auth;
}
