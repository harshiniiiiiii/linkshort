const ApiKey = require('../models/ApiKey');
const { hashApiKey, safeCompare } = require('../utils/security');
const config = require('../config/env');

async function requireApiKey(req, res, next) {
  try {
    const rawKey = req.get('x-api-key');
    if (!rawKey || !rawKey.startsWith('lsp_')) {
      return res.status(401).json({ error: { code: 'API_KEY_REQUIRED', message: 'Provide a valid x-api-key header.' } });
    }

    const apiKey = await ApiKey.findOne({ keyHash: hashApiKey(rawKey), revokedAt: null }).select('+keyHash');
    if (!apiKey) {
      return res.status(401).json({ error: { code: 'INVALID_API_KEY', message: 'The supplied API key is invalid or revoked.' } });
    }

    req.apiKey = apiKey;
    // Last-used metadata is deliberately best-effort; auth should not fail if this write fails.
    ApiKey.updateOne({ _id: apiKey._id }, { $set: { lastUsedAt: new Date() } }).catch(() => {});
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireAdminKey(req, res, next) {
  const supplied = req.get('x-admin-key') || '';
  if (!config.adminApiKey || !safeCompare(supplied, config.adminApiKey)) {
    return res.status(401).json({ error: { code: 'ADMIN_KEY_REQUIRED', message: 'A valid x-admin-key header is required.' } });
  }
  return next();
}

module.exports = { requireApiKey, requireAdminKey };
