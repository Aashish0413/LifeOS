import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { logActivity } from '../middleware/activity.js';
import type { z } from 'zod';
import type {
  createFolderSchema,
  createNoteSchema,
  noteQuerySchema,
  updateFolderSchema,
  updateNoteSchema,
} from '../validators/notes.js';

const noteInclude = {
  folder: true,
  tags: true,
} satisfies Prisma.NoteInclude;

async function assertFolder(userId: string, folderId: string | null | undefined) {
  if (!folderId) return;
  const folder = await prisma.noteFolder.findFirst({ where: { id: folderId, userId } });
  if (!folder) throw new AppError(400, 'Note folder not found', 'INVALID_FOLDER');
}

function tagNames(input?: string[]): string[] {
  return Array.from(new Set((input ?? []).map((n) => n.trim()).filter(Boolean)));
}

export async function listFolders(userId: string) {
  return prisma.noteFolder.findMany({
    where: { userId },
    include: { _count: { select: { notes: { where: { deletedAt: null } } } } },
    orderBy: { name: 'asc' },
  });
}

export async function createFolder(userId: string, input: z.infer<typeof createFolderSchema>) {
  const folder = await prisma.noteFolder.create({
    data: { userId, name: input.name, color: input.color },
  });
  await logActivity(userId, 'CREATE_NOTE_FOLDER', 'NoteFolder', folder.id);
  return folder;
}

export async function updateFolder(
  userId: string,
  id: string,
  input: z.infer<typeof updateFolderSchema>,
) {
  const existing = await prisma.noteFolder.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError(404, 'Folder not found', 'NOT_FOUND');
  return prisma.noteFolder.update({ where: { id }, data: input });
}

export async function deleteFolder(userId: string, id: string) {
  const existing = await prisma.noteFolder.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError(404, 'Folder not found', 'NOT_FOUND');
  await prisma.noteFolder.delete({ where: { id } });
  return { success: true };
}

export async function listNotes(userId: string, query: z.infer<typeof noteQuerySchema>) {
  const archived = query.archived === 'true';
  return prisma.note.findMany({
    where: {
      userId,
      deletedAt: null,
      isArchived: archived,
      ...(query.folderId ? { folderId: query.folderId } : {}),
      ...(query.pinned === 'true' ? { isPinned: true } : {}),
      ...(query.pinned === 'false' ? { isPinned: false } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { content: { contains: query.search, mode: 'insensitive' } },
              { tags: { some: { name: { contains: query.search, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    },
    include: noteInclude,
    orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
  });
}

export async function getNote(userId: string, id: string) {
  const note = await prisma.note.findFirst({
    where: { id, userId, deletedAt: null },
    include: noteInclude,
  });
  if (!note) throw new AppError(404, 'Note not found', 'NOT_FOUND');
  return note;
}

export async function createNote(userId: string, input: z.infer<typeof createNoteSchema>) {
  await assertFolder(userId, input.folderId);
  const names = tagNames(input.tags);
  const note = await prisma.note.create({
    data: {
      userId,
      title: input.title,
      content: input.content ?? '',
      folderId: input.folderId ?? null,
      isPinned: input.isPinned ?? false,
      isArchived: input.isArchived ?? false,
      tags: names.length ? { create: names.map((name) => ({ name })) } : undefined,
    },
    include: noteInclude,
  });
  await logActivity(userId, 'CREATE_NOTE', 'Note', note.id);
  return note;
}

export async function updateNote(
  userId: string,
  id: string,
  input: z.infer<typeof updateNoteSchema>,
) {
  await getNote(userId, id);
  await assertFolder(userId, input.folderId);

  const note = await prisma.$transaction(async (tx) => {
    if (input.tags !== undefined) {
      await tx.noteTag.deleteMany({ where: { noteId: id } });
    }
    return tx.note.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.content !== undefined ? { content: input.content } : {}),
        ...(input.folderId !== undefined ? { folderId: input.folderId } : {}),
        ...(input.isPinned !== undefined ? { isPinned: input.isPinned } : {}),
        ...(input.isArchived !== undefined ? { isArchived: input.isArchived } : {}),
        ...(input.tags !== undefined
          ? {
              tags: {
                create: tagNames(input.tags).map((name) => ({ name })),
              },
            }
          : {}),
      },
      include: noteInclude,
    });
  });

  await logActivity(userId, 'UPDATE_NOTE', 'Note', id);
  return note;
}

export async function deleteNote(userId: string, id: string) {
  await getNote(userId, id);
  await prisma.note.update({ where: { id }, data: { deletedAt: new Date() } });
  await logActivity(userId, 'DELETE_NOTE', 'Note', id);
  return { success: true };
}
