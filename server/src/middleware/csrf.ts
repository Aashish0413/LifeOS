import type { RequestHandler } from 'express';
import { allowedOrigins } from '../config/env.js';
import { AppError } from './errorHandler.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function originOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export const csrfProtection: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const fetchSite = req.get('sec-fetch-site');
  if (fetchSite === 'cross-site') {
    next(new AppError(403, 'Cross-site request blocked', 'CSRF_BLOCKED'));
    return;
  }

  const origin = originOf(req.get('origin'));
  const referer = originOf(req.get('referer'));
  const selfOrigin = `${req.protocol}://${req.get('host')}`;
  const allowed = new Set([...allowedOrigins, selfOrigin]);

  if (origin) {
    if (!allowed.has(origin)) {
      next(new AppError(403, 'Invalid request origin', 'CSRF_BLOCKED'));
      return;
    }
  } else if (referer && !allowed.has(referer)) {
    next(new AppError(403, 'Invalid request referer', 'CSRF_BLOCKED'));
    return;
  }

  next();
};
