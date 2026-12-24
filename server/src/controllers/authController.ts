import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import * as authService from '../services/authService.js';

const meta = (req: Request) => ({
  userAgent: req.headers['user-agent'] ?? null,
  ipAddress: req.ip ?? null,
});
const cookieToken = (req: Request): string | undefined =>
  (req.cookies as Record<string, string> | undefined)?.[authService.REFRESH_COOKIE];

export const register = asyncHandler(async (req, res: Response) => {
  const tokens = await authService.register(req.body, meta(req));
  authService.setRefreshCookie(res, tokens.refreshToken);
  res.status(201).json(tokens);
});

export const login = asyncHandler(async (req, res: Response) => {
  const tokens = await authService.login(req.body, meta(req));
  authService.setRefreshCookie(res, tokens.refreshToken);
  res.json(tokens);
});

export const refresh = asyncHandler(async (req, res: Response) => {
  const token = req.body.refreshToken ?? cookieToken(req);
  const tokens = await authService.refreshSession(token, meta(req));
  authService.setRefreshCookie(res, tokens.refreshToken);
  res.json(tokens);
});

export const logout = asyncHandler(async (req, res: Response) => {
  await authService.logout(req.body.refreshToken ?? cookieToken(req));
  authService.clearRefreshCookie(res);
  res.json({ success: true });
});

export const me = asyncHandler(async (req, res: Response) => {
  res.json(await authService.getMe(getAuth(req).userId));
});

export const forgotPassword = asyncHandler(async (req, res: Response) => {
  res.json(await authService.forgotPassword(req.body.email));
});

export const resetPassword = asyncHandler(async (req, res: Response) => {
  res.json(await authService.resetPassword(req.body));
});

export const changePassword = asyncHandler(async (req, res: Response) => {
  res.json(await authService.changePassword(getAuth(req).userId, req.body));
});
