
import type { Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import {
  invalidateSessionCache,
  invalidateUserCache,
} from '../middleware/authCache.js';
import { logActivity } from '../middleware/activity.js';
import { prisma } from '../config/prisma.js';
import { cookiesSecure } from '../config/env.js';

import {
  ACCESS_COOKIE,
  ACCESS_TTL_MS,
  REFRESH_COOKIE,
  REFRESH_TTL_DAYS,
  SESSION_TTL_DAYS,
  createSession,
  generateResetToken,
  hashToken,
  verifyRefreshToken,
  rotateRefreshToken,
  type SessionMeta,
} from '../utils/tokens.js';

import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
} from '../utils/password.js';

import { sendPasswordResetEmail } from './email.js';

import type { z } from 'zod';

import type {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/auth.js';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

const GENERIC_RESET_RESPONSE = {
  success: true,
  message:
    'If an account exists for that email, a password reset link has been sent.',
};

// --------------------------------------------------
// Authentication cookie configuration
// --------------------------------------------------

const cookieOptions = {
  httpOnly: true,
  secure: cookiesSecure,
  sameSite: (cookiesSecure ? 'none' : 'lax') as 'none' | 'lax',
  path: '/',
};

// --------------------------------------------------
// Set authentication cookies
// --------------------------------------------------

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  rememberMe: boolean,
): void {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...cookieOptions,
    maxAge: ACCESS_TTL_MS,
  });

  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...cookieOptions,
    maxAge:
      (rememberMe ? REFRESH_TTL_DAYS : SESSION_TTL_DAYS) *
      24 *
      60 *
      60 *
      1000,
  });
}

// --------------------------------------------------
// Clear authentication cookies
// --------------------------------------------------

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, cookieOptions);
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
}

// --------------------------------------------------
// Public user information
// --------------------------------------------------

export function publicUser(user: {
  id: string;
  email: string;
  role: string;
}) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
  };
}

// --------------------------------------------------
// User registration
// --------------------------------------------------

export async function register(
  input: z.infer<typeof registerSchema>,
) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(
      409,
      'An account with this email already exists',
      'EMAIL_EXISTS',
    );
  }

  const passwordHash = await hashPassword(input.password);

  let user;

  try {
    user = await prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        profile: {
          create: {
            fullName: input.fullName,
          },
        },
        setting: {
          create: {},
        },
      },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'code' in err &&
      err.code === 'P2002'
    ) {
      throw new AppError(
        409,
        'An account with this email already exists',
        'EMAIL_EXISTS',
      );
    }

    throw err;
  }

  logActivity(user.id, 'REGISTER', 'User', user.id);

  return {
    success: true,
    message: 'Account created successfully. Please sign in.',
    user: publicUser(user),
  };
}

// --------------------------------------------------
// User login
// --------------------------------------------------

export async function login(
  input: z.infer<typeof loginSchema>,
  meta: SessionMeta = {},
) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      email: true,
      role: true,
      isActive: true,
      passwordHash: true,
      tokenVersion: true,
    },
  });

  const valid = await verifyPassword(
    input.password,
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
  );

  if (!user || !valid || !user.isActive) {
    throw new AppError(
      401,
      'Invalid email or password',
      'INVALID_CREDENTIALS',
    );
  }

  logActivity(user.id, 'LOGIN', 'User', user.id);

  return createSession(
    user.id,
    user.email,
    user.tokenVersion,
    input.rememberMe ?? false,
    meta,
  );
}

// --------------------------------------------------
// Refresh authentication session
// --------------------------------------------------

export async function refreshSession(
  token: string | undefined,
  meta: SessionMeta = {},
) {
  if (!token) {
    throw new AppError(
      401,
      'Session expired',
      'SESSION_EXPIRED',
    );
  }

  return rotateRefreshToken(token, meta);
}

// --------------------------------------------------
// User logout
// --------------------------------------------------

export async function logout(
  token: string | undefined,
): Promise<void> {
  if (!token) return;

  let sid: string | undefined;

  try {
    sid = verifyRefreshToken(token).sid;
  } catch {
    return;
  }

  const result = await prisma.session.updateMany({
    where: {
      id: sid,
      refreshTokenHash: hashToken(token),
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });

  if (result.count > 0) {
    invalidateSessionCache(sid);
  }
}

// --------------------------------------------------
// Get authenticated user
// --------------------------------------------------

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

  if (!user) {
    throw new AppError(
      401,
      'Session expired',
      'SESSION_EXPIRED',
    );
  }

  return { user };
}

// --------------------------------------------------
// Forgot password
// --------------------------------------------------

export async function forgotPassword(email: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (user) {
    const token = generateResetToken();
    const tokenHash = hashToken(token);

    const expiresAt = new Date(
      Date.now() + RESET_TOKEN_TTL_MS,
    );

    await prisma.$transaction([
      prisma.passwordResetToken.updateMany({
        where: {
          userId: user.id,
          usedAt: null,
        },
        data: {
          usedAt: new Date(),
        },
      }),

      prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      }),
    ]);

    await sendPasswordResetEmail(email, token);
  }

  return GENERIC_RESET_RESPONSE;
}

// --------------------------------------------------
// Reset password
// --------------------------------------------------

export async function resetPassword(
  input: z.infer<typeof resetPasswordSchema>,
) {
  const tokenHash = hashToken(input.token);

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      usedAt: true,
    },
  });

  if (
    !record ||
    record.usedAt ||
    record.expiresAt < new Date()
  ) {
    throw new AppError(
      400,
      'Invalid or expired reset link',
      'INVALID_RESET_TOKEN',
    );
  }

  const passwordHash = await hashPassword(input.password);
  const now = new Date();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
      },
    }),

    prisma.session.updateMany({
      where: {
        userId: record.userId,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    }),

    prisma.passwordResetToken.updateMany({
      where: {
        userId: record.userId,
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    }),
  ]);

  invalidateUserCache(record.userId);

  logActivity(
    record.userId,
    'RESET_PASSWORD',
    'User',
    record.userId,
  );

  return {
    success: true,
    message: 'Password updated. Please sign in.',
  };
}

// --------------------------------------------------
// Change password
// --------------------------------------------------

export async function changePassword(
  userId: string,
  input: z.infer<typeof changePasswordSchema>,
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new AppError(
      401,
      'Session expired',
      'SESSION_EXPIRED',
    );
  }

  if (
    !(await verifyPassword(
      input.currentPassword,
      user.passwordHash,
    ))
  ) {
    throw new AppError(
      400,
      'Current password is incorrect',
      'INVALID_PASSWORD',
    );
  }

  const passwordHash = await hashPassword(input.newPassword);
  const now = new Date();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
      },
    }),

    prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    }),
  ]);

  invalidateUserCache(userId);

  logActivity(
    userId,
    'CHANGE_PASSWORD',
    'User',
    userId,
  );

  return {
    success: true,
    message: 'Password changed. Please sign in again.',
  };
}
