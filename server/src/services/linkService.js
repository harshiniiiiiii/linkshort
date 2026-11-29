import { nanoid } from "nanoid";
import QRCode from "qrcode";
import { UAParser } from "ua-parser-js";
import Link from "../models/Link.js";
import ClickEvent from "../models/ClickEvent.js";
import { HttpError } from "../middleware/errorHandler.js";
import {
  getCachedLink,
  invalidateCachedLink,
  setCachedLink,
} from "./cacheService.js";
import { env } from "../config/env.js";

const EXPIRY_PRESETS_MS = {
  "1h": 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

const MAX_COLLISION_RETRIES = 5;

function normalizeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    throw new HttpError(400, "A valid URL is required");
  }
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new HttpError(400, "URL must start with http:// or https://");
    }
    return parsed.toString();
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, "Invalid URL format");
  }
}

function parseExpiration({ expiresIn, expiresAt }) {
  if (expiresAt) {
    const date = new Date(expiresAt);
    if (Number.isNaN(date.getTime()) || date <= new Date()) {
      throw new HttpError(400, "Expiration date must be a valid future timestamp");
    }
    return date;
  }
  if (expiresIn && expiresIn !== "never") {
    const ms = EXPIRY_PRESETS_MS[expiresIn];
    if (!ms) {
      throw new HttpError(400, "Unsupported expiration preset (use 1h, 24h, 7d, 30d, or never)");
    }
    return new Date(Date.now() + ms);
  }
  return null;
}

function extractRequestMeta(req) {
  const uaString = req?.headers?.["user-agent"] || "";
  const parser = new UAParser(uaString);
  const result = parser.getResult();

  const rawDevice = result.device?.type;
  const deviceType =
    rawDevice === "mobile"
      ? "Mobile"
      : rawDevice === "tablet"
      ? "Tablet"
      : /bot|crawler|spider|curl|wget/i.test(uaString)
      ? "Bot"
      : "Desktop";

  const browser = result.browser?.name || "Unknown";
  const os = result.os?.name || "Unknown";

  let referrer = "Direct";
  const rawRef = req?.headers?.referer || req?.headers?.referrer;
  if (rawRef) {
    try {
      referrer = new URL(rawRef).hostname || "Direct";
    } catch {
      referrer = "Direct";
    }
  }

  const country =
    req?.headers?.["cf-ipcountry"] ||
    req?.headers?.["x-vercel-ip-country"] ||
    req?.headers?.["x-country"] ||
    "Local / Unknown";

  return { deviceType, browser, os, referrer, country };
}

export async function createShortLink({ url, customSlug, expiresIn, expiresAt, ownerId }) {
  const originalUrl = normalizeUrl(url);
  const expirationDate = parseExpiration({ expiresIn, expiresAt });

  if (customSlug && customSlug.trim()) {
    if (!ownerId) {
      throw new HttpError(401, "Sign in to use custom slugs");
    }
    const shortCode = customSlug.trim();
    if (!/^[a-zA-Z0-9_-]{3,32}$/.test(shortCode)) {
      throw new HttpError(400, "Custom slug must be 3-32 characters (letters, numbers, - or _)");
    }
    const existing = await Link.findOne({ shortCode });
    if (existing) {
      throw new HttpError(409, "This custom slug is already taken");
    }
    const link = await Link.create({
      originalUrl,
      shortCode,
      expiresAt: expirationDate,
      owner: ownerId,
    });
    return link;
  }

  // Random slug generation with duplicate-key retry loop
  for (let attempt = 0; attempt < MAX_COLLISION_RETRIES; attempt += 1) {
    const shortCode = nanoid(7);
    try {
      const link = await Link.create({
        originalUrl,
        shortCode,
        expiresAt: expirationDate,
        owner: ownerId || null,
      });
      return link;
    } catch (err) {
      if (err?.code === 11000 && attempt < MAX_COLLISION_RETRIES - 1) {
        continue;
      }
      throw err;
    }
  }
  throw new HttpError(500, "Failed to allocate unique short code");
}

export async function resolveAndTrackLink(shortCode, req) {
  let cached = await getCachedLink(shortCode);

  if (!cached) {
    const link = await Link.findOne({ shortCode });
    if (!link) {
      throw new HttpError(404, "Short URL not found");
    }
    cached = {
      id: link._id.toString(),
      originalUrl: link.originalUrl,
      expiresAt: link.expiresAt ? link.expiresAt.toISOString() : null,
    };

    const ttlSeconds = link.expiresAt
      ? Math.max(0, Math.floor((link.expiresAt.getTime() - Date.now()) / 1000))
      : 3600;
    if (ttlSeconds > 0) {
      await setCachedLink(shortCode, cached, Math.min(ttlSeconds, 3600));
    }
  }

  if (cached.expiresAt && new Date(cached.expiresAt) <= new Date()) {
    await invalidateCachedLink(shortCode);
    throw new HttpError(410, "This short link has expired");
  }

  const meta = extractRequestMeta(req);
  await Promise.all([
    Link.updateOne({ _id: cached.id }, { $inc: { clicks: 1 } }),
    ClickEvent.create({
      link: cached.id,
      ...meta,
    }),
  ]);

  return cached.originalUrl;
}

export async function listUserLinks(ownerId) {
  return Link.find({ owner: ownerId }).sort({ createdAt: -1 });
}

export async function deleteUserLink(shortCode, ownerId) {
  const link = await Link.findOne({ shortCode, owner: ownerId });
  if (!link) {
    throw new HttpError(404, "Link not found");
  }
  await Promise.all([
    Link.deleteOne({ _id: link._id }),
    ClickEvent.deleteMany({ link: link._id }),
    invalidateCachedLink(shortCode),
  ]);
  return { deleted: true };
}

export async function generateLinkQr(shortCode, format = "dataurl") {
  const link = await Link.findOne({ shortCode });
  if (!link) {
    throw new HttpError(404, "Short URL not found");
  }
  if (link.expiresAt && link.expiresAt <= new Date()) {
    throw new HttpError(410, "This short link has expired");
  }

  const target = `${env.appUrl}/${link.shortCode}`;
  if (format === "svg") {
    const svg = await QRCode.toString(target, { type: "svg", margin: 2, width: 256 });
    return { svg, shortUrl: target };
  }
  const qrDataUrl = await QRCode.toDataURL(target, { margin: 2, width: 256 });
  return { qrDataUrl, shortUrl: target };
}

function groupCount(events, key) {
  const counts = {};
  for (const ev of events) {
    const label = ev[key] || "Unknown";
    counts[label] = (counts[label] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

export async function getLinkAnalytics(shortCode, ownerId) {
  const link = await Link.findOne({ shortCode, owner: ownerId });
  if (!link) {
    throw new HttpError(404, "Link not found");
  }

  const events = await ClickEvent.find({ link: link._id })
    .sort({ clickedAt: -1 })
    .limit(500)
    .lean();

  return {
    link: {
      shortCode: link.shortCode,
      originalUrl: link.originalUrl,
      clicks: link.clicks,
      expiresAt: link.expiresAt,
      createdAt: link.createdAt,
    },
    breakdown: {
      devices: groupCount(events, "deviceType"),
      browsers: groupCount(events, "browser"),
      referrers: groupCount(events, "referrer"),
      countries: groupCount(events, "country"),
    },
    recentClicks: events.slice(0, 15),
  };
}
