import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import type { z } from 'zod';
import { SEARCH_TYPES, type SearchType, type searchQuerySchema } from '../validators/search.js';

export interface SearchResult {
  type: string;
  id: string;
  title: string;
  description: string;
  meta: string;
  url: string;
  score: number;
  updatedAt: string;
}

export interface SearchResponse {
  items: SearchResult[];
  counts: Record<string, number>;
  total: number;
}

interface SearchRow {
  type: string;
  id: string;
  title: string;
  description: string | null;
  meta: string | null;
  url: string;
  score: number | bigint;
  updatedAt: Date | string;
  total_count: number | bigint;
}

interface BranchContext {
  userId: string;
  term: string;
  pattern: string;
  prefix: string;
}

const CACHE_TTL_MS = 8_000;
const MAX_ENTRIES_PER_USER = 60;
const MAX_USERS = 200;

const userCaches = new Map<string, Map<string, { value: SearchResponse; expiresAt: number }>>();
const inflight = new Map<string, Promise<SearchResponse>>();

export function invalidateSearchCache(userId?: string): void {
  if (userId) {
    userCaches.delete(userId);
    for (const key of inflight.keys()) {
      if (key.startsWith(`${userId}:`)) inflight.delete(key);
    }
    return;
  }
  userCaches.clear();
  inflight.clear();
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function cleanSnippet(value: string): string {
  return decodeEntities(value.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' '))
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

function scoreSql(column: string, ctx: BranchContext): Prisma.Sql {
  const col = Prisma.raw(column);
  return Prisma.sql`
    CASE
      WHEN LOWER(${col}) = LOWER(${ctx.term}) THEN 4
      WHEN ${col} ILIKE ${ctx.prefix} ESCAPE '\\' THEN 3
      WHEN ${col} ILIKE ${ctx.pattern} ESCAPE '\\' THEN 2
      ELSE 1
    END
  `;
}

function like(value: string, pattern: string): Prisma.Sql {
  return Prisma.sql`${Prisma.raw(value)} ILIKE ${pattern} ESCAPE '\\'`;
}

const branches: Record<SearchType, (ctx: BranchContext) => Prisma.Sql> = {
  task: (ctx) => Prisma.sql`
    SELECT 'task'::text AS type, t.id, t.title, LEFT(COALESCE(t.description, ''), 280) AS description,
      COALESCE(c.name, '') AS meta, '/tasks'::text AS url,
      ${scoreSql('t.title', ctx)} AS score, t."updatedAt"
    FROM "Task" t
    LEFT JOIN "TaskCategory" c ON c.id = t."categoryId"
    WHERE t."userId" = ${ctx.userId} AND t."deletedAt" IS NULL
      AND (${like('t.title', ctx.pattern)} OR ${like('t.description', ctx.pattern)}
        OR ${like('c.name', ctx.pattern)}
        OR EXISTS (SELECT 1 FROM "_TaskToTaskTag" tt JOIN "TaskTag" tg ON tg.id = tt."B"
                   WHERE tt."A" = t.id AND ${like('tg.name', ctx.pattern)})
        OR EXISTS (SELECT 1 FROM "Subtask" st WHERE st."taskId" = t.id AND ${like('st.title', ctx.pattern)}))`,

  note: (ctx) => Prisma.sql`
    SELECT 'note'::text, n.id, n.title,
      CASE
        WHEN position(LOWER(${ctx.term}) in LOWER(COALESCE(n.content, ''))) > 0
        THEN substring(COALESCE(n.content, '') FROM GREATEST(1, position(LOWER(${ctx.term}) in LOWER(COALESCE(n.content, ''))) - 60) FOR 240)
        ELSE LEFT(COALESCE(n.content, ''), 240)
      END AS description,
      COALESCE(f.name, 'General') AS meta, '/notes'::text AS url,
      ${scoreSql('n.title', ctx)} AS score, n."updatedAt"
    FROM "Note" n
    LEFT JOIN "NoteFolder" f ON f.id = n."folderId"
    WHERE n."userId" = ${ctx.userId} AND n."deletedAt" IS NULL AND n."isArchived" = false
      AND (${like('n.title', ctx.pattern)} OR ${like('n.content', ctx.pattern)}
        OR ${like('f.name', ctx.pattern)}
        OR EXISTS (SELECT 1 FROM "NoteTag" nt WHERE nt."noteId" = n.id AND ${like('nt.name', ctx.pattern)}))`,

  event: (ctx) => Prisma.sql`
    SELECT 'event'::text, e.id, e.title, LEFT(COALESCE(e.description, ''), 280) AS description,
      COALESCE(e.location, e.category, '') AS meta, '/schedule'::text AS url,
      ${scoreSql('e.title', ctx)} AS score, e."updatedAt"
    FROM "Event" e
    WHERE e."userId" = ${ctx.userId} AND e."deletedAt" IS NULL
      AND (${like('e.title', ctx.pattern)} OR ${like('e.description', ctx.pattern)}
        OR ${like('e.location', ctx.pattern)} OR ${like('e.category', ctx.pattern)})`,

  goal: (ctx) => Prisma.sql`
    SELECT 'goal'::text, g.id, g.title, LEFT(COALESCE(g.description, ''), 280) AS description,
      COALESCE(g.category, 'Goal') AS meta, '/goals'::text AS url,
      ${scoreSql('g.title', ctx)} AS score, g."updatedAt"
    FROM "Goal" g
    WHERE g."userId" = ${ctx.userId} AND g."deletedAt" IS NULL
      AND (${like('g.title', ctx.pattern)} OR ${like('g.description', ctx.pattern)}
        OR ${like('g.category', ctx.pattern)})`,

  milestone: (ctx) => Prisma.sql`
    SELECT 'milestone'::text, m.id, m.title, ''::text AS description,
      'Goal · ' || g.title AS meta, '/goals'::text AS url,
      ${scoreSql('m.title', ctx)} AS score, m."updatedAt"
    FROM "GoalMilestone" m
    JOIN "Goal" g ON g.id = m."goalId"
    WHERE g."userId" = ${ctx.userId} AND g."deletedAt" IS NULL
      AND ${like('m.title', ctx.pattern)}`,

  routine: (ctx) => Prisma.sql`
    SELECT 'routine'::text, r.id, r.name, LEFT(COALESCE(r.description, ''), 280) AS description,
      COALESCE(r.category, 'Routine') AS meta, '/routines'::text AS url,
      ${scoreSql('r.name', ctx)} AS score, r."updatedAt"
    FROM "Routine" r
    WHERE r."userId" = ${ctx.userId} AND r."deletedAt" IS NULL
      AND (${like('r.name', ctx.pattern)} OR ${like('r.description', ctx.pattern)}
        OR ${like('r.category', ctx.pattern)})`,

  income: (ctx) => Prisma.sql`
    SELECT 'income'::text, i.id, i.title, LEFT(COALESCE(i.description, ''), 280) AS description,
      COALESCE(i.category, 'Income') AS meta, '/finance'::text AS url,
      ${scoreSql('i.title', ctx)} AS score, i."updatedAt"
    FROM "Income" i
    WHERE i."userId" = ${ctx.userId}
      AND (${like('i.title', ctx.pattern)} OR ${like('i.description', ctx.pattern)}
        OR ${like('i.category', ctx.pattern)})`,

  expense: (ctx) => Prisma.sql`
    SELECT 'expense'::text, e.id, e.title, LEFT(COALESCE(e.description, ''), 280) AS description,
      COALESCE(e.category, 'Expense') AS meta, '/finance'::text AS url,
      ${scoreSql('e.title', ctx)} AS score, e."updatedAt"
    FROM "Expense" e
    WHERE e."userId" = ${ctx.userId}
      AND (${like('e.title', ctx.pattern)} OR ${like('e.description', ctx.pattern)}
        OR ${like('e.category', ctx.pattern)})`,

  taskCategory: (ctx) => Prisma.sql`
    SELECT 'taskCategory'::text, c.id, c.name, ''::text AS description,
      'Task category'::text AS meta, '/tasks'::text AS url,
      ${scoreSql('c.name', ctx)} AS score, c."updatedAt"
    FROM "TaskCategory" c
    WHERE c."userId" = ${ctx.userId} AND ${like('c.name', ctx.pattern)}`,

  noteFolder: (ctx) => Prisma.sql`
    SELECT 'noteFolder'::text, f.id, f.name, ''::text AS description,
      'Note folder'::text AS meta, '/notes'::text AS url,
      ${scoreSql('f.name', ctx)} AS score, f."updatedAt"
    FROM "NoteFolder" f
    WHERE f."userId" = ${ctx.userId} AND ${like('f.name', ctx.pattern)}`,

  account: (ctx) => Prisma.sql`
    SELECT 'account'::text, a.id, a.name, ''::text AS description,
      'Finance account · ' || a.currency AS meta, '/finance'::text AS url,
      ${scoreSql('a.name', ctx)} AS score, a."updatedAt"
    FROM "FinanceAccount" a
    WHERE a."userId" = ${ctx.userId} AND ${like('a.name', ctx.pattern)}`,
};

async function executeSearch(userId: string, query: z.infer<typeof searchQuerySchema>): Promise<SearchResponse> {
  const term = query.q.trim();
  const escaped = escapeLike(term);
  const limit = query.limit ?? 6;
  const requested = query.types ? new Set<string>(query.types) : null;
  const selectedTypes = SEARCH_TYPES.filter((t) => !requested || requested.has(t));
  const ctx: BranchContext = {
    userId,
    term,
    pattern: `%${escaped}%`,
    prefix: `${escaped}%`,
  };

  const unionSql = Prisma.join(selectedTypes.map((t) => branches[t](ctx)), '\n      UNION ALL\n      ');

  const rows = await prisma.$queryRaw<SearchRow[]>(Prisma.sql`
    WITH matches AS (
      ${unionSql}
    ),
    ranked AS (
      SELECT *,
        COUNT(*) OVER (PARTITION BY type) AS total_count,
        ROW_NUMBER() OVER (
          PARTITION BY type ORDER BY score DESC, "updatedAt" DESC, id ASC
        ) AS rn
      FROM matches
    )
    SELECT type, id, title, description, meta, url, score, "updatedAt", total_count
    FROM ranked
    WHERE rn <= ${limit}
    ORDER BY score DESC, "updatedAt" DESC, type ASC, id ASC
  `);

  const items: SearchResult[] = rows.map((r) => ({
    type: r.type,
    id: r.id,
    title: r.title,
    description: r.description ? cleanSnippet(r.description) : '',
    meta: r.meta ?? '',
    url: r.url,
    score: Number(r.score),
    updatedAt: new Date(r.updatedAt).toISOString(),
  }));

  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.type] = Number(r.total_count);
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return { items, counts, total };
}

export async function globalSearch(
  userId: string,
  query: z.infer<typeof searchQuerySchema>,
): Promise<SearchResponse> {
  const term = query.q.trim();
  const requested = query.types ? new Set<string>(query.types) : null;
  const selectedTypes = SEARCH_TYPES.filter((t) => !requested || requested.has(t));
  const limit = query.limit ?? 6;
  const key = `${selectedTypes.join(',')}:${term.toLowerCase()}:${limit}`;

  let userCache = userCaches.get(userId);
  if (!userCache) {
    userCache = new Map();
    userCaches.set(userId, userCache);
    if (userCaches.size > MAX_USERS) {
      const oldest = userCaches.keys().next().value;
      if (oldest !== undefined) userCaches.delete(oldest);
    }
  }
  const cached = userCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const flightKey = `${userId}:${key}`;
  const existing = inflight.get(flightKey);
  if (existing) return existing;

  const promise = executeSearch(userId, query)
    .then((value) => {
      if (userCaches.has(userId)) {
        userCache!.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
        if (userCache!.size > MAX_ENTRIES_PER_USER) {
          const oldest = userCache!.keys().next().value;
          if (oldest !== undefined) userCache!.delete(oldest);
        }
      }
      return value;
    })
    .finally(() => {
      inflight.delete(flightKey);
    });

  inflight.set(flightKey, promise);
  return promise;
}
