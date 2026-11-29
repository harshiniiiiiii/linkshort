import Redis from "ioredis";
import { env } from "../config/env.js";

const MAX_MEMORY_ENTRIES = 5000;
const memoryStore = new Map();
let redisClient = null;

if (env.redisUrl) {
  redisClient = new Redis(env.redisUrl, {
    maxRetriesPerRequest: 2,
    lazyConnect: true,
  });
  redisClient.on("error", (err) => {
    console.warn("[Cache] Redis error, falling back to memory:", err.message);
  });
}

const counters = {
  hits: 0,
  misses: 0,
};

function cacheKey(shortCode) {
  return `link:${shortCode}`;
}

export async function getCachedLink(shortCode) {
  const key = cacheKey(shortCode);

  if (redisClient && redisClient.status === "ready") {
    try {
      const raw = await redisClient.get(key);
      if (raw) {
        counters.hits += 1;
        return JSON.parse(raw);
      }
      counters.misses += 1;
      return null;
    } catch {
      // Fall through to memory cache
    }
  }

  const entry = memoryStore.get(key);
  if (!entry) {
    counters.misses += 1;
    return null;
  }
  if (entry.expiresAtMs && entry.expiresAtMs <= Date.now()) {
    memoryStore.delete(key);
    counters.misses += 1;
    return null;
  }

  // Refresh LRU order
  memoryStore.delete(key);
  memoryStore.set(key, entry);
  counters.hits += 1;
  return entry.value;
}

export async function setCachedLink(shortCode, value, ttlSeconds = 3600) {
  if (ttlSeconds <= 0) return;
  const key = cacheKey(shortCode);

  if (redisClient && redisClient.status === "ready") {
    try {
      await redisClient.set(key, JSON.stringify(value), "EX", Math.floor(ttlSeconds));
      return;
    } catch {
      // Fall through to memory cache
    }
  }

  if (memoryStore.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memoryStore.keys().next().value;
    memoryStore.delete(oldestKey);
  }
  memoryStore.set(key, {
    value,
    expiresAtMs: Date.now() + ttlSeconds * 1000,
  });
}

export async function invalidateCachedLink(shortCode) {
  const key = cacheKey(shortCode);
  memoryStore.delete(key);
  if (redisClient && redisClient.status === "ready") {
    try {
      await redisClient.del(key);
    } catch {
      // Ignore Redis errors on invalidation
    }
  }
}

export function clearMemoryCache() {
  memoryStore.clear();
  counters.hits = 0;
  counters.misses = 0;
}

export function getCacheStats() {
  return {
    backend: redisClient && redisClient.status === "ready" ? "redis" : "memory-lru",
    entries: memoryStore.size,
    hits: counters.hits,
    misses: counters.misses,
  };
}

export async function closeCache() {
  if (redisClient) {
    await redisClient.quit().catch(() => {});
  }
}
