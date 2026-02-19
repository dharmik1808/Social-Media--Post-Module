/**
 * Simple in-memory cache implementation
 * Similar to Redis behavior but without persistence
 * Used for caching feed results and engagement counts
 */
export class InMemoryCache {
  store = new Map();

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    
    // Check if entry has expired
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key, value, ttlMs) {
    const expiresAt = typeof ttlMs === "number" ? Date.now() + ttlMs : null;
    this.store.set(key, { value, expiresAt });
  }

  delete(key) {
    this.store.delete(key);
  }

  clear() {
    this.store.clear();
  }
}

/**
 * Generate cache key for feed queries
 * Normalizes userIds by sorting them so same users in different order = same key
 */
export function makeFeedCacheKey(userIds, limit, cursor) {
  const normalizedUsers = [...userIds].sort().join(",");
  const c = cursor ?? "null";
  return `feed:${normalizedUsers}:limit=${limit}:cursor=${c}`;
}

export function makeEngagementCacheKey(postId) {
  return `engagement:${postId}`;
}
