import type { Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import * as service from '../services/goalService.js';

export const listGoals = asyncHandler(async (req, res: Response) => {
  res.json(await service.listGoals(getAuth(req).userId, req.query as never));
});
export const getStats = asyncHandler(async (req, res: Response) => {
  res.json(await service.getGoalStats(getAuth(req).userId));
});
export const getGoal = asyncHandler(async (req, res: Response) => {
  res.json(await service.getGoal(getAuth(req).userId, req.params.id));
});
export const createGoal = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createGoal(getAuth(req).userId, req.body));
});
export const updateGoal = asyncHandler(async (req, res: Response) => {
  res.json(await service.updateGoal(getAuth(req).userId, req.params.id, req.body));
});
export const deleteGoal = asyncHandler(async (req, res: Response) => {
  res.json(await service.deleteGoal(getAuth(req).userId, req.params.id));
});
export const addProgress = asyncHandler(async (req, res: Response) => {
  res.json(await service.addGoalProgress(getAuth(req).userId, req.params.id, req.body));
});
export const createMilestone = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createMilestone(getAuth(req).userId, req.params.id, req.body));
});
export const updateMilestone = asyncHandler(async (req, res: Response) => {
  res.json(
    await service.updateMilestone(
      getAuth(req).userId,
      req.params.id,
      req.params.mid,
      req.body,
    ),
  );
});
export const deleteMilestone = asyncHandler(async (req, res: Response) => {
  res.json(await service.deleteMilestone(getAuth(req).userId, req.params.id, req.params.mid));
});
