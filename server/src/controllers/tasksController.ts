import type { Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import * as service from '../services/taskService.js';

export const listTasks = asyncHandler(async (req, res: Response) => {
  res.json(await service.listTasks(getAuth(req).userId, req.query as never));
});
export const getStats = asyncHandler(async (req, res: Response) => {
  res.json(await service.getTaskStats(getAuth(req).userId));
});
export const getTask = asyncHandler(async (req, res: Response) => {
  res.json(await service.getTask(getAuth(req).userId, req.params.id));
});
export const createTask = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createTask(getAuth(req).userId, req.body));
});
export const updateTask = asyncHandler(async (req, res: Response) => {
  res.json(await service.updateTask(getAuth(req).userId, req.params.id, req.body));
});
export const deleteTask = asyncHandler(async (req, res: Response) => {
  res.json(await service.deleteTask(getAuth(req).userId, req.params.id));
});
export const createSubtask = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createSubtask(getAuth(req).userId, req.params.id, req.body));
});
export const updateSubtask = asyncHandler(async (req, res: Response) => {
  res.json(
    await service.updateSubtask(
      getAuth(req).userId,
      req.params.id,
      req.params.subtaskId,
      req.body,
    ),
  );
});
export const listCategories = asyncHandler(async (req, res: Response) => {
  res.json(await service.listTaskCategories(getAuth(req).userId));
});
export const createCategory = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createTaskCategory(getAuth(req).userId, req.body));
});
