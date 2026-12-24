import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import multer from 'multer';
import jwt from 'jsonwebtoken';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND'));
};

function isPrismaKnownError(err: unknown): err is Prisma.PrismaClientKnownRequestError {
  return err instanceof Prisma.PrismaClientKnownRequestError;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        message: err.message,
        ...(err.code ? { code: err.code } : {}),
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    res.status(400).json({
      error: {
        message: err.code === 'LIMIT_FILE_SIZE' ? 'File too large (max 5MB)' : err.message,
        code: err.code,
      },
    });
    return;
  }

  if (err instanceof jwt.TokenExpiredError || err instanceof jwt.JsonWebTokenError) {
    res.status(401).json({ error: { message: 'Invalid or expired token', code: 'INVALID_TOKEN' } });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: { message: 'Invalid JSON body', code: 'INVALID_JSON' } });
    return;
  }

  if (isPrismaKnownError(err)) {
    const meta = err.meta as { target?: string[] } | undefined;
    switch (err.code) {
      case 'P2002':
        res.status(409).json({
          error: {
            message: `A record with this ${meta?.target?.join(', ') ?? 'value'} already exists`,
            code: 'CONFLICT',
          },
        });
        return;
      case 'P2025':
        res.status(404).json({ error: { message: 'Record not found', code: 'NOT_FOUND' } });
        return;
      case 'P2003':
        res.status(400).json({
          error: { message: 'Referenced record does not exist', code: 'INVALID_REFERENCE' },
        });
        return;
      default:
        console.error('[Prisma error]', err);
        res.status(500).json({ error: { message: 'Database error', code: 'DATABASE_ERROR' } });
        return;
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    res.status(400).json({ error: { message: 'Invalid database query', code: 'BAD_REQUEST' } });
    return;
  }

  console.error('[Unhandled error]', err);
  res.status(500).json({
    error: {
      message: err instanceof Error ? err.message : 'Internal server error',
      code: 'INTERNAL_ERROR',
    },
  });
};
