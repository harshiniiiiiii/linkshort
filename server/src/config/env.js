const dotenv = require('dotenv');
dotenv.config();

function numberFromEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: numberFromEnv('PORT', 4000),
  appUrl: (process.env.APP_URL || 'http://localhost:4000').replace(/\/$/, ''),
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/linkshortpro',
  redisUrl: process.env.REDIS_URL || '',
  adminApiKey: process.env.ADMIN_API_KEY || '',
  analyticsSalt: process.env.ANALYTICS_SALT || 'local-only-change-me',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:8080')
    .split(',').map((item) => item.trim()).filter(Boolean),
  trustProxy: process.env.TRUST_PROXY === 'true',
  rateLimitWindowMs: numberFromEnv('RATE_LIMIT_WINDOW_MS', 60_000),
  rateLimitMax: numberFromEnv('RATE_LIMIT_MAX', 120),
};

if (config.nodeEnv === 'production') {
  if (!config.adminApiKey || config.adminApiKey.length < 32) {
    throw new Error('ADMIN_API_KEY must be set to at least 32 characters in production.');
  }
  if (config.analyticsSalt.length < 32 || config.analyticsSalt === 'local-only-change-me') {
    throw new Error('ANALYTICS_SALT must be a unique secret of at least 32 characters in production.');
  }
}

module.exports = config;
