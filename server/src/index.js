const { createApp } = require('./app');
const { connectDatabase } = require('./config/database');
const { connectRedis, closeRedis } = require('./config/redis');
const config = require('./config/env');

async function start() {
  await connectDatabase();
  await connectRedis();
  const app = createApp();
  const server = app.listen(config.port, () => console.log(`LinkShort Pro API listening on port ${config.port}`));

  async function shutdown(signal) {
    console.log(`${signal} received; shutting down gracefully.`);
    server.close(async () => {
      await closeRedis();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((error) => {
  console.error('Failed to start LinkShort Pro:', error);
  process.exit(1);
});
