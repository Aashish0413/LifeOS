import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { prisma } from '../config/prisma.js';
import { AppError } from './errorHandler.js';
import { verifyAccessToken } from '../utils/tokens.js';

export interface AuthContext {
  userId: string;
  email: string;
  role: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

const USER_CACHE_TTL_MS = 15_000;
const userCache = new Map<string, { value: AuthContext; expiresAt: number }>();

export function invalidateUserCache(userId: string) {
  userCache.delete(userId);
}

async function resolveAuth(req: Request): Promise<AuthContext | null> {
  const token = extractBearer(req);
  if (!token) return null;
  const payload = verifyAccessToken(token);
  const cached = userCache.get(payload.sub);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, role: true, isActive: true },
  });
  if (!user || !user.isActive) {
    userCache.delete(payload.sub);
    throw new AppError(401, 'User account unavailable', 'USER_INACTIVE');
  }
  const value = { userId: user.id, email: user.email, role: user.role };
  if (userCache.size > 1000) userCache.clear();
  userCache.set(payload.sub, { value, expiresAt: Date.now() + USER_CACHE_TTL_MS });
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
