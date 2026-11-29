import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

import { env } from "./config/env.js";
import { attachSession } from "./middleware/attachSession.js";
import { errorHandler } from "./middleware/errorHandler.js";
import authRoutes from "./routes/authRoutes.js";
import linkRoutes from "./routes/linkRoutes.js";
import { resolveAndTrackLink } from "./services/linkService.js";
import { getCacheStats } from "./services/cacheService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(__dirname, "../../client/dist");

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, "");
        if (env.clientOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked origin: ${origin}`));
      },
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(attachSession);

  app.get("/api/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      cache: getCacheStats(),
    });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/links", linkRoutes);

  if (env.isProd && fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get(["/", "/auth", "/dashboard"], (_req, res) => {
      res.sendFile("index.html", { root: clientDistDir });
    });
  } else {
    app.get("/", (_req, res) => {
      res.status(200).json({
        service: "linkshort-api",
        status: "running",
        health: "/api/health",
      });
    });
  }

  // Use 302 Found so browsers do not permanently cache redirects and analytics remain accurate
  app.get("/:code", async (req, res) => {
    const targetUrl = await resolveAndTrackLink(req.params.code, req);
    res.redirect(302, targetUrl);
  });

  app.use(errorHandler);
  return app;
}
