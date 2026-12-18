class BoundedCache {
  constructor(maxEntries = 100) {
    this.maxEntries = maxEntries;
    this.map = new Map();
  }

  get(key) {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key);
    // Refresh recency
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }

  set(key, value) {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) {
        this.map.delete(oldestKey);
      }
    }
    this.map.set(key, value);
  }

  delete(key) {
    this.map.delete(key);
  }

  deleteByPrefix(prefix) {
    for (const key of Array.from(this.map.keys())) {
      if (String(key).startsWith(prefix)) {
        this.map.delete(key);
      }
    }
  }

  entries() {
    return Array.from(this.map.entries());
  }

  clear() {
    this.map.clear();
  }
}

export const feedCache = new BoundedCache(10);
export const profileCache = new BoundedCache(80);
export const followListCache = new BoundedCache(120);
export const searchCache = new BoundedCache(100);
export const commentsCache = new BoundedCache(200);

export function clearAllAppCaches() {
  feedCache.clear();
  profileCache.clear();
  followListCache.clear();
  searchCache.clear();
  commentsCache.clear();
}
