import dotenv from "dotenv";

dotenv.config();

export const env = {
  port: Number(process.env.PORT) || 4000,
  mongoUri: process.env.MONGO_URI || "mongodb://127.0.0.1:27017/link_shortener",
  jwtSecret: process.env.JWT_SECRET || "dev-secret-change-in-production",
  appUrl: process.env.APP_URL || "http://localhost:4000",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  redisUrl: process.env.REDIS_URL || "",
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX) || 30,
  isProd: process.env.NODE_ENV === "production",
};
