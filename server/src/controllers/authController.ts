import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import { REFRESH_COOKIE } from '../utils/tokens.js';
import * as authService from '../services/authService.js';

const meta = (req: Request) => ({
  userAgent: req.headers['user-agent'] ?? null,
  ipAddress: req.ip ?? null,
});
const cookieToken = (req: Request): string | undefined =>
  (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];

export const register = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await authService.register(req.body));
});

export const login = asyncHandler(async (req, res: Response) => {
  const session = await authService.login(req.body, meta(req));
  authService.setAuthCookies(res, session.accessToken, session.refreshToken, session.rememberMe);
  res.json({ user: session.user });
});

export const refresh = asyncHandler(async (req, res: Response) => {
  const session = await authService.refreshSession(cookieToken(req), meta(req));
  authService.setAuthCookies(res, session.accessToken, session.refreshToken, session.rememberMe);
  res.json({ user: session.user });
});

export const logout = asyncHandler(async (req, res: Response) => {
  await authService.logout(cookieToken(req));
  authService.clearAuthCookies(res);
  res.json({ success: true });
});

export const me = asyncHandler(async (req, res: Response) => {
  res.json(await authService.getMe(getAuth(req).userId));
});

export const forgotPassword = asyncHandler(async (req, res: Response) => {
  res.json(await authService.forgotPassword(req.body.email));
});

export const resetPassword = asyncHandler(async (req, res: Response) => {
  authService.clearAuthCookies(res);
  res.json(await authService.resetPassword(req.body));
});

export const changePassword = asyncHandler(async (req, res: Response) => {
  const result = await authService.changePassword(getAuth(req).userId, req.body);
  authService.clearAuthCookies(res);
  res.json(result);
});
