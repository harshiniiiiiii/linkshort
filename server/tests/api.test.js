import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import Account from "../src/models/Account.js";
import Link from "../src/models/Link.js";
import ClickEvent from "../src/models/ClickEvent.js";
import { clearMemoryCache, closeCache } from "../src/services/cacheService.js";
import { createRateLimiter } from "../src/middleware/rateLimiter.js";
import express from "express";

const TEST_MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/link_shortener_test";

let app;

beforeAll(async () => {
  process.env.DISABLE_RATE_LIMIT = "true";
  await mongoose.connect(TEST_MONGO_URI);
  app = createApp();
});

beforeEach(async () => {
  await Promise.all([
    Account.deleteMany({}),
    Link.deleteMany({}),
    ClickEvent.deleteMany({}),
  ]);
  clearMemoryCache();
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await closeCache();
});

describe("Health & Core API", () => {
  it("returns health status and cache metrics", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.cache).toHaveProperty("backend");
  });
});

describe("Authentication Flow", () => {
  it("registers, fetches /me, logs out, and logs back in", async () => {
    const agent = request.agent(app);

    const regRes = await agent.post("/api/auth/register").send({
      name: "Alice",
      email: "alice@example.com",
      password: "Password123!",
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.email).toBe("alice@example.com");
    expect(regRes.body.user.passwordHash).toBeUndefined();

    const meRes = await agent.get("/api/auth/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.name).toBe("Alice");

    const logoutRes = await agent.post("/api/auth/logout");
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await agent.get("/api/auth/me");
    expect(meAfterLogout.status).toBe(401);

    const loginRes = await agent.post("/api/auth/login").send({
      email: "alice@example.com",
      password: "Password123!",
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe("alice@example.com");
  });

  it("rejects duplicate email registration and invalid login password", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Bob",
      email: "bob@example.com",
      password: "Password123!",
    });

    const dupRes = await request(app).post("/api/auth/register").send({
      name: "Bob 2",
      email: "bob@example.com",
      password: "Password123!",
    });
    expect(dupRes.status).toBe(409);

    const badPass = await request(app).post("/api/auth/login").send({
      email: "bob@example.com",
      password: "wrong-password",
    });
    expect(badPass.status).toBe(401);
  });
});

describe("Links, Redirects, Expiry, QR, Analytics & Cache", () => {
  it("creates anonymous short link, serves QR, redirects with 302, and hits cache", async () => {
    const createRes = await request(app)
      .post("/api/links")
      .send({ url: "https://example.com/docs" });

    expect(createRes.status).toBe(201);
    const code = createRes.body.link.shortCode;
    expect(code).toHaveLength(7);

    // QR Code JSON + SVG
    const qrJson = await request(app).get(`/api/links/${code}/qr`);
    expect(qrJson.status).toBe(200);
    expect(qrJson.body.qrDataUrl).toMatch(/^data:image\/png;base64,/);

    const qrSvg = await request(app).get(`/api/links/${code}/qr?format=svg`);
    expect(qrSvg.status).toBe(200);
    const svgContent = qrSvg.text || qrSvg.body.toString("utf8");
    expect(svgContent).toContain("<svg");

    // First redirect (cache miss -> populate)
    const r1 = await request(app).get(`/${code}`);
    expect(r1.status).toBe(302);
    expect(r1.headers.location).toBe("https://example.com/docs");

    // Second redirect (cache hit)
    const r2 = await request(app).get(`/${code}`);
    expect(r2.status).toBe(302);

    const health = await request(app).get("/api/health");
    expect(health.body.cache.hits).toBeGreaterThanOrEqual(1);
  });

  it("supports custom slugs, analytics breakdown, and deletion for authenticated users", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send({
      name: "Carol",
      email: "carol@example.com",
      password: "Password123!",
    });

    const unauthCustom = await request(app)
      .post("/api/links")
      .send({ url: "https://example.com", slug: "my-slug" });
    expect(unauthCustom.status).toBe(401);

    const customRes = await agent
      .post("/api/links")
      .send({ url: "https://example.com/launch", slug: "launch-2026", expiresIn: "7d" });
    expect(customRes.status).toBe(201);
    expect(customRes.body.link.shortCode).toBe("launch-2026");
    expect(customRes.body.link.expiresAt).toBeTruthy();

    // Duplicate custom slug
    const dupSlug = await agent
      .post("/api/links")
      .send({ url: "https://example.com/other", slug: "launch-2026" });
    expect(dupSlug.status).toBe(409);

    // Simulate mobile click with referrer and country header
    await request(app)
      .get("/launch-2026")
      .set("User-Agent", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148")
      .set("Referer", "https://news.ycombinator.com/item?id=1")
      .set("CF-IPCountry", "IN");

    const analyticsRes = await agent.get("/api/links/launch-2026/analytics");
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.link.clicks).toBe(1);
    expect(analyticsRes.body.breakdown.devices[0].name).toBe("Mobile");
    expect(analyticsRes.body.breakdown.referrers[0].name).toBe("news.ycombinator.com");
    expect(analyticsRes.body.breakdown.countries[0].name).toBe("IN");

    // Delete link
    const delRes = await agent.delete("/api/links/launch-2026");
    expect(delRes.status).toBe(200);

    const afterDelete = await request(app).get("/launch-2026");
    expect(afterDelete.status).toBe(404);
  });

  it("returns 410 Gone for expired links", async () => {
    await Link.create({
      originalUrl: "https://example.com/old",
      shortCode: "expired1",
      expiresAt: new Date(Date.now() - 60_000),
    });

    const res = await request(app).get("/expired1");
    expect(res.status).toBe(410);
    expect(res.body.message).toMatch(/expired/i);
  });
});

describe("Rate Limiting Middleware", () => {
  it("enforces max request limit with HTTP 429", async () => {
    delete process.env.DISABLE_RATE_LIMIT;
    const limitedApp = express();
    limitedApp.post("/limited", createRateLimiter({ windowMs: 60_000, max: 2 }), (_req, res) =>
      res.status(200).json({ ok: true })
    );

    expect((await request(limitedApp).post("/limited")).status).toBe(200);
    expect((await request(limitedApp).post("/limited")).status).toBe(200);
    const blocked = await request(limitedApp).post("/limited");
    expect(blocked.status).toBe(429);

    process.env.DISABLE_RATE_LIMIT = "true";
  });
});
