const ApiKey = require('../models/ApiKey');
const { generateApiKey, hashApiKey } = require('../utils/security');
const { createApiKeySchema } = require('../utils/validation');

async function createApiKey(req, res, next) {
  try {
    const parsed = createApiKeySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0].message } });

    const rawKey = generateApiKey();
    const record = await ApiKey.create({ label: parsed.data.label, keyHash: hashApiKey(rawKey) });
    return res.status(201).json({
      message: 'API key created. Copy it now; it will not be shown again.',
      apiKey: rawKey,
      key: { id: record._id, label: record.label, createdAt: record.createdAt },
    });
  } catch (error) { return next(error); }
}

async function revokeApiKey(req, res, next) {
  try {
    const mongoose = require('mongoose');
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid API key ID.' } });
    }
    const key = await ApiKey.findOneAndUpdate(
      { _id: req.params.id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { new: true },
    );
    if (!key) return res.status(404).json({ error: { code: 'API_KEY_NOT_FOUND', message: 'API key not found or already revoked.' } });
    return res.status(200).json({ message: 'API key revoked.', key: { id: key._id, label: key.label, revokedAt: key.revokedAt } });
  } catch (error) { return next(error); }
}

module.exports = { createApiKey, revokeApiKey };
