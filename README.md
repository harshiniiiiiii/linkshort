# LinkShort — URL Shortener & Click Analytics Platform

[![CI](https://github.com/harshiniiiiiii/linkshort/actions/workflows/ci.yml/badge.svg)](https://github.com/harshiniiiiiii/linkshort/actions/workflows/ci.yml)

A full-stack URL shortener built with **Express 5**, **MongoDB**, **Redis / LRU Cache**, and **React 19 + Vite + Tailwind CSS v4**. Designed for fast redirects, clean link management, and actionable analytics.

---

## Features

- **Instant URL Shortening**: Generates 7-character Base64URL slugs via `nanoid` with automatic collision retry.
- **Custom Slugs & Link Management**: Authenticated users can claim custom slugs (`3–32` chars), view all links, and delete links cleanly.
- **Link Expiration (`410 Gone`)**: Optional TTL presets (`1h`, `24h`, `7d`, `30d`) or custom ISO expiration timestamps; expired links return `HTTP 410 Gone` and invalidate cache entries.
- **QR Code Generation**: On-demand PNG Data URL and SVG QR code generation (`GET /api/links/:code/qr`) with one-click download.
- **Click Analytics**: Tracks clicks with parsed **Device** (Desktop/Mobile/Tablet/Bot), **Browser**, **Referrer**, and **Country** headers (`CF-IPCountry` / `X-Vercel-IP-Country`).
- **Redirect Cache (Redis + In-Memory LRU Fallback)**: Cache-aside lookup (`getCachedLink` -> MongoDB fallback -> `setCachedLink`) powered by `ioredis` when `REDIS_URL` is configured, gracefully falling back to a bounded 5,000-entry LRU TTL cache locally.
- **IP Rate Limiting**: Sliding-window protection (`express-rate-limit`) on auth and link-creation routes with standard `RateLimit-*` headers and `429` JSON responses.

---

## Screenshots

| Home Shortener | Sign In / Register |
| :---: | :---: |
| ![Home Page](docs/screenshots/home.png) | ![Auth Page](docs/screenshots/auth.png) |

| Dashboard & Links Table | QR Code Modal | Click Analytics Modal |
| :---: | :---: | :---: |
| ![Dashboard](docs/screenshots/dashboard.png) | ![QR Modal](docs/screenshots/qr-modal.png) | ![Analytics Modal](docs/screenshots/analytics-modal.png) |

---

## Architecture

```text
Client (React 19, Vite, TanStack Router/Query, Redux Toolkit)
   │
   ▼ HTTP (Same-origin in production / Vite proxy in dev)
Express 5 Server (server/src/app.js)
   ├── /api/auth/*     ──► authLimiter ──► authService ──► MongoDB (Account)
   ├── /api/links/*    ──► linkCreationLimiter ──► linkService ──► MongoDB (Link, ClickEvent)
   ├── /api/links/:c/qr──► qrcode (PNG Data URL / SVG)
   └── GET /:code      ──► Cache-Aside (Redis or Memory LRU)
                              ├── Cache Hit  ──► 302 Redirect + ClickEvent
                              └── Cache Miss ──► MongoDB Link ──► Populate Cache ──► 302 Redirect
```

### Engineering Trade-offs

1. **Slug Collision Handling**:
   - **Choice**: `nanoid(7)` (64-symbol alphabet, $64^7 \approx 4.4 \times 10^{12}$ combinations) backed by a MongoDB unique index and a 5-attempt retry loop on `E11000` duplicate-key errors.
   - **Trade-off**: Avoids the single-point-of-failure coordination bottleneck of an auto-incrementing central counter or ZooKeeper range allocator, while keeping collisions statistically negligible until billions of active links exist. Custom slugs bypass retries and return `409 Conflict` immediately.

2. **`301` Permanent vs `302` Temporary Redirects**:
   - **Choice**: `302 Found` (`res.redirect(302, targetUrl)`).
   - **Trade-off**: Browsers aggressively cache `301 Moved Permanently` responses locally, bypassing our server on repeat visits. That breaks **click analytics**, **link expiration (`410 Gone`)**, and **link deletion**. Using `302` sacrifices client-side caching in exchange for accurate telemetry and lifecycle control. (At scale, an edge worker or CDN can still serve the redirect in <5ms while emitting async analytics.)

3. **Scaling Redirects to High QPS**:
   - **Read Path**: Put Redis Cluster (or Cloudflare KV / edge cache) in front of the database using cache-aside with TTL capped to `min(1h, expiresAt - now)`. Most workloads are 90%+ read-heavy; a small Redis cluster absorbs tens of thousands of QPS easily.
   - **Write Path (Analytics Bottleneck)**: Currently, each redirect awaits `Link.updateOne($inc)` + `ClickEvent.create()`. To scale past ~5k–10k QPS, we would decouple telemetry from the redirect response: push click events onto a non-blocking stream (Kafka / Redis Streams / SQS) and have batch workers flush aggregated click counts and `ClickEvent` documents to MongoDB/ClickHouse asynchronously.
   - **Database Sharding**: Partition the `links` collection by hash of `shortCode` so point lookups (`{ shortCode }`) always route to a single shard.

---

## Quick Start

### 1. Local Development

```bash
# Server (requires MongoDB running on 127.0.0.1:27017)
cd server
npm install
npm run dev

# Client (in another terminal)
cd client
npm install
npm run dev
```

### 2. Run API Tests

```bash
cd server
npm test
```

### 3. Production / Docker Deployment

```bash
docker compose up --build
```

Or deploy directly to Render using the included [render.yaml](render.yaml) and [Dockerfile](Dockerfile).
