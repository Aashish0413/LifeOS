import type { Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import * as service from '../services/routineService.js';

export const listRoutines = asyncHandler(async (req, res: Response) => {
  res.json(await service.listRoutines(getAuth(req).userId, req.query as never));
});
export const getStats = asyncHandler(async (req, res: Response) => {
  res.json(await service.getRoutineStats(getAuth(req).userId));
});
export const getRoutine = asyncHandler(async (req, res: Response) => {
  res.json(await service.getRoutine(getAuth(req).userId, req.params.id));
});
export const createRoutine = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createRoutine(getAuth(req).userId, req.body));
});
export const updateRoutine = asyncHandler(async (req, res: Response) => {
  res.json(await service.updateRoutine(getAuth(req).userId, req.params.id, req.body));
});
export const deleteRoutine = asyncHandler(async (req, res: Response) => {
  res.json(await service.deleteRoutine(getAuth(req).userId, req.params.id));
});
export const toggleDate = asyncHandler(async (req, res: Response) => {
  res.json(await service.toggleRoutineDate(getAuth(req).userId, req.params.id, req.body));
});
export const toggleActive = asyncHandler(async (req, res: Response) => {
  res.json(await service.toggleRoutineActive(getAuth(req).userId, req.params.id, req.body));
});
