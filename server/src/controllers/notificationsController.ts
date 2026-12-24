import type { Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import * as service from '../services/notificationService.js';

export const listNotifications = asyncHandler(async (req, res: Response) => {
  res.json(await service.listNotifications(getAuth(req).userId));
});
export const markRead = asyncHandler(async (req, res: Response) => {
  res.json(await service.markRead(getAuth(req).userId, req.params.id));
});
export const markAllRead = asyncHandler(async (req, res: Response) => {
  res.json(await service.markAllRead(getAuth(req).userId));
});
export const createNotification = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createNotification(getAuth(req).userId, req.body));
});
export const deleteNotification = asyncHandler(async (req, res: Response) => {
  res.json(await service.deleteNotification(getAuth(req).userId, req.params.id));
});
