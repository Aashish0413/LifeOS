import type { Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { logActivity } from '../middleware/activity.js';

export const getProfile = asyncHandler(async (req, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: getAuth(req).userId },
    include: { profile: true },
  });
  if (!user) throw new AppError(404, 'User not found', 'NOT_FOUND');
  res.json(user.profile ?? { fullName: user.email.split('@')[0] });
});

export const updateProfile = asyncHandler(async (req, res: Response) => {
  const userId = getAuth(req).userId;
  const profile = await prisma.userProfile.upsert({
    where: { userId },
    update: req.body,
    create: {
      userId,
      fullName: typeof req.body.fullName === 'string' ? req.body.fullName : 'LifeOS User',
      ...req.body,
    },
  });
  await logActivity(userId, 'UPDATE_PROFILE', 'UserProfile', profile.id);
  res.json(profile);
});

export const uploadAvatar = asyncHandler(async (req, res: Response) => {
  if (!req.file) throw new AppError(400, 'File is required', 'MISSING_FILE');
  const userId = getAuth(req).userId;
  const url = `/uploads/${req.file.filename}`;
  await prisma.userProfile.upsert({
    where: { userId },
    update: { avatarUrl: url },
    create: { userId, fullName: 'LifeOS User', avatarUrl: url },
  });
  await logActivity(userId, 'UPDATE_AVATAR', 'UserProfile');
  res.json({ url });
});
