const mongoose = require('mongoose');

const apiKeySchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true, maxlength: 80 },
  keyHash: { type: String, required: true, unique: true, select: false },
  createdAt: { type: Date, default: Date.now, immutable: true },
  lastUsedAt: { type: Date, default: null },
  revokedAt: { type: Date, default: null },
}, { versionKey: false });

module.exports = mongoose.model('ApiKey', apiKeySchema);
