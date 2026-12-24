import type { Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { AppError } from '../middleware/errorHandler.js';
import { prisma } from '../config/prisma.js';
import { getAuth } from '../middleware/auth.js';
import { logActivity } from '../middleware/activity.js';

export const uploadFile = asyncHandler(async (req, res: Response) => {
  const file = req.file;
  if (!file) throw new AppError(400, 'File is required (field: file)', 'MISSING_FILE');
  const url = `/uploads/${file.filename}`;
  const attachment = await prisma.attachment.create({
    data: {
      userId: getAuth(req).userId,
      fileName: file.filename,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      url,
    },
  });
  await logActivity(getAuth(req).userId, 'UPLOAD_FILE', 'Attachment', attachment.id);
  res.status(201).json({
    url,
    fileName: file.filename,
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
  });
});
