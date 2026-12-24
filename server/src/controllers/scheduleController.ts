import type { Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import * as service from '../services/scheduleService.js';

export const listEvents = asyncHandler(async (req, res: Response) => {
  res.json(await service.listEvents(getAuth(req).userId, req.query as never));
});
export const getEvent = asyncHandler(async (req, res: Response) => {
  res.json(await service.getEvent(getAuth(req).userId, req.params.id));
});
export const createEvent = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createEvent(getAuth(req).userId, req.body));
});
export const updateEvent = asyncHandler(async (req, res: Response) => {
  res.json(await service.updateEvent(getAuth(req).userId, req.params.id, req.body));
});
export const deleteEvent = asyncHandler(async (req, res: Response) => {
  res.json(await service.deleteEvent(getAuth(req).userId, req.params.id));
});
export const listCategories = asyncHandler(async (req, res: Response) => {
  res.json(await service.listEventCategories(getAuth(req).userId));
});
export const createCategory = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createEventCategory(getAuth(req).userId, req.body));
});
export const deleteCategory = asyncHandler(async (req, res: Response) => {
  res.json(await service.deleteEventCategory(getAuth(req).userId, req.params.id));
});
