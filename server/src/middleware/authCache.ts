const userCache = new Map<string, { value: unknown; expiresAt: number }>();

export function getAuthCache<T>(key: string): T | undefined {
  const entry = userCache.get(key);
  return entry && entry.expiresAt > Date.now() ? (entry.value as T) : undefined;
}

export function setAuthCache<T>(key: string, value: T, ttlMs: number): void {
  if (userCache.size > 1000) userCache.clear();
  userCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function deleteAuthCache(key: string): void {
  userCache.delete(key);
}

export function invalidateSessionCache(sessionId: string): void {
  for (const key of userCache.keys()) {
    if (key.endsWith(`:${sessionId}`)) userCache.delete(key);
  }
}

export function invalidateUserCache(userId: string): void {
  for (const key of userCache.keys()) {
    if (key.startsWith(`${userId}:`)) userCache.delete(key);
  }
}
