import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

export function createRateLimiter({ windowMs = 15 * 60 * 1000, max = env.rateLimitMax, message } = {}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => process.env.DISABLE_RATE_LIMIT === "true",
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message: message || "Too many requests, please try again later.",
      });
    },
  });
}

export const linkCreationLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: env.rateLimitMax,
  message: "Link creation rate limit exceeded. Please wait before creating more links.",
});

export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many authentication attempts. Please try again shortly.",
});
