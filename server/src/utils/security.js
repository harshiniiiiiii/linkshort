const crypto = require('node:crypto');

function hashApiKey(apiKey) {
  return crypto.createHash('sha256').update(apiKey).digest('hex');
}

function generateApiKey() {
  return `lsp_${crypto.randomBytes(32).toString('base64url')}`;
}

function safeCompare(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function hashVisitor(ip, salt) {
  if (!ip) return 'unknown';
  return crypto.createHmac('sha256', salt).update(ip).digest('hex');
}

module.exports = { hashApiKey, generateApiKey, safeCompare, hashVisitor };
