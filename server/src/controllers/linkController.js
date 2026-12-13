const crypto = require('node:crypto');
const mongoose = require('mongoose');
const Link = require('../models/Link');
const Click = require('../models/Click');
const config = require('../config/env');
const { createLinkSchema, updateLinkSchema } = require('../utils/validation');
const { getCachedLink, cacheLink, invalidateLink } = require('../services/cacheService');
const { hashVisitor } = require('../utils/security');

function makeSlug() {
  // A URL-safe 9-character identifier from random bytes.
  return crypto.randomBytes(7).toString('base64url').replace(/[-_]/g, 'a').slice(0, 9);
}

function shortUrl(slug) { return `${config.appUrl}/r/${slug}`; }

async function createLink(req, res, next) {
  try {
    const parsed = createLinkSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0].message } });

    const { originalUrl, customSlug, expiresAt } = parsed.data;
    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
      return res.status(400).json({ error: { code: 'INVALID_EXPIRY', message: 'Expiry must be in the future.' } });
    }

    let slug = customSlug;
    if (!slug) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const candidate = makeSlug();
        // Unique index remains the source of truth for collisions.
        const exists = await Link.exists({ slug: candidate });
        if (!exists) { slug = candidate; break; }
      }
      if (!slug) return res.status(503).json({ error: { code: 'SLUG_UNAVAILABLE', message: 'Could not generate a unique slug. Please retry.' } });
    }

    const link = await Link.create({ originalUrl, slug, expiresAt: expiresAt || null });
    return res.status(201).json({
      link: {
        id: link._id,
        slug: link.slug,
        originalUrl: link.originalUrl,
        shortUrl: shortUrl(link.slug),
        expiresAt: link.expiresAt,
        isActive: link.isActive,
        createdAt: link.createdAt,
      },
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: { code: 'SLUG_TAKEN', message: 'That custom slug is already in use.' } });
    return next(error);
  }
}

async function listLinks(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
    const filter = search ? { $or: [
      { slug: { $regex: escapeRegex(search), $options: 'i' } },
      { originalUrl: { $regex: escapeRegex(search), $options: 'i' } },
    ] } : {};

    const [links, total] = await Promise.all([
      Link.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Link.countDocuments(filter),
    ]);
    const ids = links.map((link) => link._id);
    const counts = ids.length ? await Click.aggregate([
      { $match: { linkId: { $in: ids } } },
      { $group: { _id: '$linkId', totalClicks: { $sum: 1 } } },
    ]) : [];
    const countById = new Map(counts.map((row) => [String(row._id), row.totalClicks]));

    return res.json({
      links: links.map((link) => ({
        id: link._id,
        slug: link.slug,
        originalUrl: link.originalUrl,
        shortUrl: shortUrl(link.slug),
        expiresAt: link.expiresAt,
        isActive: link.isActive,
        createdAt: link.createdAt,
        totalClicks: countById.get(String(link._id)) || 0,
      })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) { return next(error); }
}

function escapeRegex(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

async function updateLink(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid link ID.' } });
    const parsed = updateLinkSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0].message } });

    const updates = { ...parsed.data };
    if (updates.expiresAt && new Date(updates.expiresAt).getTime() <= Date.now()) {
      return res.status(400).json({ error: { code: 'INVALID_EXPIRY', message: 'Expiry must be in the future.' } });
    }
    if (updates.expiresAt !== undefined && updates.expiresAt !== null) updates.expiresAt = new Date(updates.expiresAt);

    const link = await Link.findByIdAndUpdate(req.params.id, { $set: { ...updates, updatedAt: new Date() } }, { new: true, runValidators: true });
    if (!link) return res.status(404).json({ error: { code: 'LINK_NOT_FOUND', message: 'Link not found.' } });
    await invalidateLink(link.slug);
    return res.json({ link: { id: link._id, slug: link.slug, originalUrl: link.originalUrl, shortUrl: shortUrl(link.slug), expiresAt: link.expiresAt, isActive: link.isActive, updatedAt: link.updatedAt } });
  } catch (error) { return next(error); }
}

async function deleteLink(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid link ID.' } });
    const link = await Link.findByIdAndDelete(req.params.id);
    if (!link) return res.status(404).json({ error: { code: 'LINK_NOT_FOUND', message: 'Link not found.' } });
    await Promise.all([Click.deleteMany({ linkId: link._id }), invalidateLink(link.slug)]);
    return res.status(204).send();
  } catch (error) { return next(error); }
}

async function getLinkAnalytics(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid link ID.' } });
    const link = await Link.findById(req.params.id).lean();
    if (!link) return res.status(404).json({ error: { code: 'LINK_NOT_FOUND', message: 'Link not found.' } });

    const days = Math.min(90, Math.max(1, Number.parseInt(req.query.days, 10) || 7));
    const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const match = { linkId: link._id, clickedAt: { $gte: from } };
    const [total, visitors, daily, referrers, recent] = await Promise.all([
      Click.countDocuments(match),
      Click.distinct('visitorHash', match),
      Click.aggregate([
        { $match: match },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$clickedAt' } }, clicks: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Click.aggregate([
        { $match: match },
        { $group: { _id: '$referrerHost', clicks: { $sum: 1 } } },
        { $sort: { clicks: -1 } }, { $limit: 5 },
      ]),
      Click.find(match).sort({ clickedAt: -1 }).limit(10).select('clickedAt referrerHost userAgent').lean(),
    ]);

    return res.json({
      link: { id: link._id, slug: link.slug, originalUrl: link.originalUrl, shortUrl: shortUrl(link.slug), isActive: link.isActive },
      periodDays: days,
      totalClicks: total,
      uniqueVisitors: visitors.filter((value) => value !== 'unknown').length,
      dailyClicks: fillDailySeries(daily, days),
      topReferrers: referrers.map((row) => ({ referrer: row._id || 'Direct', clicks: row.clicks })),
      recentClicks: recent,
    });
  } catch (error) { return next(error); }
}

function fillDailySeries(rows, days) {
  const values = new Map(rows.map((row) => [row._id, row.clicks]));
  const result = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - offset);
    const key = date.toISOString().slice(0, 10);
    result.push({ date: key, clicks: values.get(key) || 0 });
  }
  return result;
}

async function getDashboardSummary(req, res, next) {
  try {
    const days = Math.min(90, Math.max(1, Number.parseInt(req.query.days, 10) || 7));
    const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const [totalLinks, activeLinks, totalClicks, dailyRows] = await Promise.all([
      Link.countDocuments(),
      Link.countDocuments({ isActive: true, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }),
      Click.countDocuments({ clickedAt: { $gte: from } }),
      Click.aggregate([
        { $match: { clickedAt: { $gte: from } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$clickedAt' } }, clicks: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);
    return res.json({ totalLinks, activeLinks, totalClicks, periodDays: days, dailyClicks: fillDailySeries(dailyRows, days) });
  } catch (error) { return next(error); }
}

async function redirectLink(req, res, next) {
  try {
    const { slug } = req.params;
    let link = await getCachedLink(slug);
    if (!link) {
      const databaseLink = await Link.findOne({ slug }).lean();
      if (!databaseLink) return res.status(404).send('This short link does not exist.');
      link = {
        id: String(databaseLink._id),
        originalUrl: databaseLink.originalUrl,
        expiresAt: databaseLink.expiresAt,
        isActive: databaseLink.isActive,
      };
      await cacheLink(slug, link);
    }

    if (!link.isActive || (link.expiresAt && new Date(link.expiresAt).getTime() <= Date.now())) {
      return res.status(410).send('This short link is no longer active.');
    }

    const referer = req.get('referer');
    let referrerHost = 'Direct';
    if (referer) {
      try { referrerHost = new URL(referer).hostname.slice(0, 255) || 'Direct'; }
      catch { referrerHost = 'Other'; }
    }
    const click = new Click({
      linkId: link.id,
      referrerHost,
      userAgent: (req.get('user-agent') || 'Unknown').slice(0, 300),
      visitorHash: hashVisitor(req.ip || req.socket.remoteAddress, config.analyticsSalt),
    });
    await click.save();
    return res.redirect(302, link.originalUrl);
  } catch (error) { return next(error); }
}

module.exports = { createLink, listLinks, updateLink, deleteLink, getLinkAnalytics, getDashboardSummary, redirectLink };
