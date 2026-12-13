const { getRedis } = require('../config/redis');

const REDIRECT_TTL_SECONDS = 60;

async function getCachedLink(slug) {
  const redis = getRedis();
  if (!redis) return null;
  try {
    const value = await redis.get(`redirect:${slug}`);
    return value ? JSON.parse(value) : null;
  } catch (error) {
    console.warn('Redis cache read failed:', error.message);
    return null;
  }
}

async function cacheLink(slug, link) {
  const redis = getRedis();
  if (!redis) return;
  let ttl = REDIRECT_TTL_SECONDS;
  if (link.expiresAt) {
    const secondsUntilExpiry = Math.floor((new Date(link.expiresAt).getTime() - Date.now()) / 1000);
    ttl = Math.min(ttl, secondsUntilExpiry);
  }
  if (ttl <= 0) return;
  try {
    await redis.set(`redirect:${slug}`, JSON.stringify(link), { EX: ttl });
  } catch (error) {
    console.warn('Redis cache write failed:', error.message);
  }
}

async function invalidateLink(slug) {
  const redis = getRedis();
  if (!redis) return;
  try { await redis.del(`redirect:${slug}`); }
  catch (error) { console.warn('Redis cache invalidation failed:', error.message); }
}

module.exports = { getCachedLink, cacheLink, invalidateLink };
