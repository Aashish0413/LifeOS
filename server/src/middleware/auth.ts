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

async function resolveAuth(req: Request): Promise<AuthContext | null> {
  const token = extractBearer(req);
  if (!token) return null;
  const payload = verifyAccessToken(token);
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, role: true, isActive: true },
  });
  if (!user || !user.isActive) {
    throw new AppError(401, 'User account unavailable', 'USER_INACTIVE');
  }
  return { userId: user.id, email: user.email, role: user.role };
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
