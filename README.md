# LinkShort Pro

A full-stack URL shortener built to demonstrate practical backend engineering: API-key authentication, custom aliases, expiring links, click analytics, Redis caching, rate limiting, automated tests, Docker, and OpenAPI documentation.

## Features

- Create, list, update, and delete short links.
- Optional custom aliases and expiry dates.
- Redirect tracking with click timestamps, referrer host, and user-agent.
- Privacy-conscious visitor counting: raw IP addresses are **not** stored; a salted HMAC is stored instead.
- Redis cache for redirect lookups, with a MongoDB fallback if Redis is unavailable.
- Redis-backed rate limiting, with an in-memory fallback for local development.
- Hashed API keys; the original key is shown only once.
- Analytics per link and a seven-day dashboard summary.
- OpenAPI specification and Swagger UI.
- Unit tests for validation and key-handling utilities.

## Tech stack

- **Frontend:** React 19 + Vite
- **Backend:** Node.js 22 + Express 5
- **Database:** MongoDB + Mongoose
- **Caching / distributed rate limiting:** Redis + node-redis
- **Validation:** Zod
- **Testing:** Node's built-in test runner
- **Deployment:** Docker Compose + Nginx

## Run with Docker (recommended)

1. Install Docker Desktop.
2. Copy `.env.example` to `.env`.
3. Replace both secret values in `.env` with long random values. For example, generate them with `openssl rand -hex 32` in a terminal. Never commit `.env`.
4. Start the stack:

   ```bash
   docker compose up --build
   ```

5. Open [http://localhost:8080](http://localhost:8080).

The dashboard needs an API key. Create one with the admin bootstrap secret from `.env`:

```bash
curl -X POST http://localhost:8080/api/v1/api-keys \
  -H 'Content-Type: application/json' \
  -H 'x-admin-key: YOUR_ADMIN_API_KEY' \
  -d '{"label":"My dashboard key"}'
```

Copy the `apiKey` value from the response. It is displayed only at creation time. Paste it into the dashboard. The API key is kept in the browser session storage and is cleared when the session ends. Keep the returned `key.id` so you can revoke it later:

```bash
curl -X DELETE http://localhost:8080/api/v1/api-keys/KEY_RECORD_ID \
  -H 'x-admin-key: YOUR_ADMIN_API_KEY'
```

## Run locally without Docker

Prerequisites: Node.js 22.12+, MongoDB 7.2+ (8 recommended), and Redis 7.2+ (8 recommended).

```bash
cp .env.example .env
# Edit secrets and set APP_URL=http://localhost:4000 for this non-Docker setup.
npm install
npm run dev
```

- Frontend: [http://localhost:5173](http://localhost:5173)
- Backend: [http://localhost:4000](http://localhost:4000)
- Swagger UI: [http://localhost:4000/docs](http://localhost:4000/docs)
- OpenAPI JSON: [http://localhost:4000/openapi.json](http://localhost:4000/openapi.json)

Create an API key using the same `curl` request, but use `http://localhost:4000` as the base URL.

## API overview

All management endpoints require the `x-api-key` header, except health checks, redirect requests, Swagger docs, and API-key creation (which requires `x-admin-key`).

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Health check |
| `POST` | `/api/v1/api-keys` | Create an API key using the admin bootstrap secret |
| `DELETE` | `/api/v1/api-keys/:id` | Revoke an API key using the admin bootstrap secret |
| `POST` | `/api/v1/links` | Create a short link |
| `GET` | `/api/v1/links` | List links (`page`, `limit`, `search`) |
| `PATCH` | `/api/v1/links/:id` | Update destination, expiry, or active status |
| `DELETE` | `/api/v1/links/:id` | Delete a link and its click events |
| `GET` | `/api/v1/links/:id/analytics` | Per-link analytics (`days`, 1–90) |
| `GET` | `/api/v1/dashboard/summary` | Dashboard metrics (`days`, 1–90) |
| `GET` | `/r/:slug` | Redirect and record a click |

### Create a link

```bash
curl -X POST http://localhost:4000/api/v1/links \
  -H 'Content-Type: application/json' \
  -H 'x-api-key: YOUR_API_KEY' \
  -d '{"originalUrl":"https://example.com/article","customSlug":"my-article","expiresAt":"2027-01-31T23:59:59.000Z"}'
```

`customSlug` and `expiresAt` are optional. Slugs must be 3–32 characters and contain only letters, numbers, `_` or `-`. Only `http` and `https` destination URLs are accepted.

### Update a link

```bash
curl -X PATCH http://localhost:4000/api/v1/links/LINK_ID \
  -H 'Content-Type: application/json' \
  -H 'x-api-key: YOUR_API_KEY' \
  -d '{"isActive":false}'
```

### Get analytics

```bash
curl 'http://localhost:4000/api/v1/links/LINK_ID/analytics?days=7' \
  -H 'x-api-key: YOUR_API_KEY'
```

## Tests

```bash
npm test
```

The tests use Node's built-in test runner and do not require MongoDB or Redis. `npm install` creates a lockfile; commit `package-lock.json` so later installs use a reproducible dependency tree.

## Benchmark redirect performance

Create a test short link first, then run the benchmark against it:

```bash
TARGET_URL=http://localhost:8080/r/my-test-link REQUESTS=100 CONCURRENCY=20 npm run benchmark --workspace server
```

Run the same command with Redis enabled and disabled, using the same request count and concurrency. The default rate limit is 120 requests per minute; for larger tests, temporarily raise `RATE_LIMIT_MAX` in `.env` and restart the stack. Record the measured p50/p95/p99 latency and throughput in your README. This is a simple load probe, not a substitute for a production load test; do not run it against a service you do not own.

## Architecture

```text
Browser (React)
      |
      v
 Nginx :8080  -------- /api/* and /r/* --------> Express :4000
                                                     |
                                         +-----------+-----------+
                                         |                       |
                                      MongoDB                  Redis
                                  links / API keys       redirect cache /
                                  click events           rate-limit counters
```

### Important design decisions

1. **Store a hash of API keys, not the raw key.** A leaked database does not directly reveal working API credentials.
2. **Use a dedicated admin bootstrap secret to create API keys.** This avoids shipping a default public API key. Rotate the bootstrap secret after setup using your deployment's secret manager.
3. **Cache redirect lookups, not analytics.** Redirects are latency-sensitive; analytics remain in MongoDB and are queried for reporting.
4. **Invalidate cache on mutations.** Destination, active-state, and delete operations clear the corresponding Redis entry.
5. **Do not store raw IP addresses.** A keyed hash supports approximate unique-visitor metrics without keeping the original address.
6. **Use 302 redirects.** This avoids browsers permanently caching a destination while a link is changed.
7. **Keep rate limiting distributed when Redis is available.** The in-memory fallback is intended for local development or temporary Redis outages; it is not shared across multiple app instances.

## Before putting it on the public internet

This is a portfolio-grade starter, not a fully operated SaaS. Before public production use, add account ownership and tenant isolation, HTTPS, a managed secrets store, an API-key rotation workflow, bot filtering, abuse reporting, link safety checks, retention controls for click events, structured monitoring, and a distributed job/queue strategy for high-volume analytics. Set `TRUST_PROXY` only to the exact proxy topology you control. Do not expose the admin bootstrap key to the browser.

## Suggested portfolio demo

1. Create a link with a memorable alias.
2. Open the short URL in an incognito tab a few times.
3. Show the click count and daily analytics in the dashboard.
4. Disable the link and demonstrate the `410 Gone` response.
5. Re-enable it, change its destination, and show that the Redis cache is invalidated.
6. Compare redirect latency with Redis enabled and disabled; report your actual measured results rather than inventing a benchmark.
