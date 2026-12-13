const mongoose = require('mongoose');

const clickSchema = new mongoose.Schema({
  linkId: { type: mongoose.Schema.Types.ObjectId, ref: 'Link', required: true, index: true },
  clickedAt: { type: Date, default: Date.now, index: true },
  referrerHost: { type: String, default: 'Direct', maxlength: 255 },
  userAgent: { type: String, default: 'Unknown', maxlength: 300 },
  visitorHash: { type: String, default: 'unknown', maxlength: 64 },
}, { versionKey: false });

clickSchema.index({ linkId: 1, clickedAt: -1 });

module.exports = mongoose.model('Click', clickSchema);
