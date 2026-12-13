const mongoose = require('mongoose');

const linkSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 32 },
  originalUrl: { type: String, required: true, maxlength: 2048 },
  expiresAt: { type: Date, default: null },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now, immutable: true },
  updatedAt: { type: Date, default: Date.now },
}, { versionKey: false });

linkSchema.index({ createdAt: -1 });
linkSchema.index({ slug: 1 }, { unique: true });

module.exports = mongoose.model('Link', linkSchema);
