import type { Response } from 'express';
import { asyncHandler } from '../utils/response.js';
import { getAuth } from '../middleware/auth.js';
import * as service from '../services/noteService.js';

export const listFolders = asyncHandler(async (req, res: Response) => {
  res.json(await service.listFolders(getAuth(req).userId));
});
export const createFolder = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createFolder(getAuth(req).userId, req.body));
});
export const updateFolder = asyncHandler(async (req, res: Response) => {
  res.json(await service.updateFolder(getAuth(req).userId, req.params.id, req.body));
});
export const deleteFolder = asyncHandler(async (req, res: Response) => {
  res.json(await service.deleteFolder(getAuth(req).userId, req.params.id));
});
export const listNotes = asyncHandler(async (req, res: Response) => {
  res.json(await service.listNotes(getAuth(req).userId, req.query as never));
});
export const getNote = asyncHandler(async (req, res: Response) => {
  res.json(await service.getNote(getAuth(req).userId, req.params.id));
});
export const createNote = asyncHandler(async (req, res: Response) => {
  res.status(201).json(await service.createNote(getAuth(req).userId, req.body));
});
export const updateNote = asyncHandler(async (req, res: Response) => {
  res.json(await service.updateNote(getAuth(req).userId, req.params.id, req.body));
});
export const deleteNote = asyncHandler(async (req, res: Response) => {
  res.json(await service.deleteNote(getAuth(req).userId, req.params.id));
});
