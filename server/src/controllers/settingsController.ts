import type { Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import { workbookToBuffer, serializeJsonExport } from '../utils/export.js';
import * as authService from '../services/authService.js';
import * as service from '../services/settingsService.js';

export const getSettings = asyncHandler(async (req, res: Response) => {
  res.json(await service.getSettings(getAuth(req).userId));
});
export const updateSettings = asyncHandler(async (req, res: Response) => {
  res.json(await service.updateSettings(getAuth(req).userId, req.body));
});
export const changePassword = asyncHandler(async (req, res: Response) => {
  res.json(await authService.changePassword(getAuth(req).userId, req.body));
});
export const getSessions = asyncHandler(async (req, res: Response) => {
  res.json(await service.getSessions(getAuth(req).userId));
});
export const logoutAll = asyncHandler(async (req, res: Response) => {
  const result = await service.logoutAll(getAuth(req).userId);
  authService.clearRefreshCookie(res);
  res.json(result);
});
export const exportData = asyncHandler(async (req, res: Response) => {
  const { type, format } = req.query as { type: service.ExportType; format: 'xlsx' | 'json' };
  const stamp = new Date().toISOString().slice(0, 10);
  if (format === 'json') {
    const data = await service.getExportData(getAuth(req).userId, type);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="lifeos-${type}-${stamp}.json"`);
    res.send(serializeJsonExport(data));
    return;
  }
  const workbook = await service.buildExportWorkbook(getAuth(req).userId, type);
  const buffer = await workbookToBuffer(workbook);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="lifeos-${type}-${stamp}.xlsx"`);
  res.send(buffer);
});
export const restore = asyncHandler(async (req, res: Response) => {
  res.json(await service.restoreData(getAuth(req).userId, req.body));
});
export const getActivity = asyncHandler(async (req, res: Response) => {
  const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 50;
  res.json(await service.getActivity(getAuth(req).userId, limit));
});
