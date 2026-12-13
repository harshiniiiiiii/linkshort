const { createClient } = require('redis');
const config = require('./env');

let client = null;

async function connectRedis() {
  if (!config.redisUrl) {
    console.warn('REDIS_URL is not configured; using in-memory rate limiting and database lookups.');
    return null;
  }

  const candidate = createClient({ url: config.redisUrl });
  candidate.on('error', (error) => console.error('Redis error:', error.message));

  try {
    await candidate.connect();
    client = candidate;
    console.log('Redis connected');
    return client;
  } catch (error) {
    console.warn(`Redis unavailable (${error.message}); continuing without Redis.`);
    try { candidate.destroy(); } catch (_) { /* already closed */ }
    client = null;
    return null;
  }
}

function getRedis() {
  return client?.isReady ? client : null;
}

async function closeRedis() {
  if (client?.isOpen) await client.quit();
  client = null;
}

module.exports = { connectRedis, getRedis, closeRedis };
