const crypto = require('node:crypto');
const { getRedis } = require('../config/redis');
const config = require('../config/env');

const memoryBuckets = new Map();
const RATE_LIMIT_SCRIPT = `
  local count = redis.call('INCR', KEYS[1])
  if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
  local ttl = redis.call('PTTL', KEYS[1])
  return { count, ttl }
`;

function rateLimit(options = {}) {
  const windowMs = options.windowMs || config.rateLimitWindowMs;
  const max = options.max || config.rateLimitMax;
  const name = options.name || 'api';

  return async function rateLimitMiddleware(req, res, next) {
    const identity = req.ip || req.socket.remoteAddress || 'unknown';
    const safeIdentity = crypto.createHash('sha256').update(identity).digest('hex');
    const key = `rate:${name}:${safeIdentity}`;

    try {
      const redis = getRedis();
      let count;
      let resetMs;

      if (redis) {
        const result = await redis.eval(RATE_LIMIT_SCRIPT, {
          keys: [key],
          arguments: [String(windowMs)],
        });
        count = Number(result[0]);
        resetMs = Math.max(0, Number(result[1]));
      } else {
        const now = Date.now();
        let bucket = memoryBuckets.get(key);
        if (!bucket || bucket.resetAt <= now) {
          bucket = { count: 0, resetAt: now + windowMs };
          memoryBuckets.set(key, bucket);
        }
        bucket.count += 1;
        count = bucket.count;
        resetMs = Math.max(0, bucket.resetAt - now);
        if (memoryBuckets.size > 10_000) {
          for (const [bucketKey, value] of memoryBuckets) {
            if (value.resetAt <= now) memoryBuckets.delete(bucketKey);
          }
        }
      }

      res.setHeader('RateLimit-Limit', String(max));
      res.setHeader('RateLimit-Remaining', String(Math.max(0, max - count)));
      res.setHeader('RateLimit-Reset', String(Math.ceil(resetMs / 1000)));

      if (count > max) {
        return res.status(429).json({
          error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again shortly.' },
        });
      }
      return next();
    } catch (error) {
      // If Redis drops after startup, preserve a local safety limit rather than
      // turning every request into a 500. This fallback is per-process only.
      console.warn('Redis rate-limit command failed; using the local fallback:', error.message);
      const now = Date.now();
      let bucket = memoryBuckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        bucket = { count: 0, resetAt: now + windowMs };
        memoryBuckets.set(key, bucket);
      }
      bucket.count += 1;
      const resetMs = Math.max(0, bucket.resetAt - now);
      res.setHeader('RateLimit-Limit', String(max));
      res.setHeader('RateLimit-Remaining', String(Math.max(0, max - bucket.count)));
      res.setHeader('RateLimit-Reset', String(Math.ceil(resetMs / 1000)));
      if (bucket.count > max) {
        return res.status(429).json({
          error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again shortly.' },
        });
      }
      return next();
    }
  };
}

module.exports = { rateLimit };
