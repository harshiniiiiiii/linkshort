const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validateHttpUrl, createLinkSchema, updateLinkSchema,
} = require('../src/utils/validation');
const { hashApiKey, generateApiKey, safeCompare, hashVisitor } = require('../src/utils/security');

test('accepts only absolute http and https URLs', () => {
  assert.equal(validateHttpUrl('https://example.com/path'), true);
  assert.equal(validateHttpUrl('http://localhost:3000'), true);
  assert.equal(validateHttpUrl('javascript:alert(1)'), false);
  assert.equal(validateHttpUrl('file:///etc/passwd'), false);
  assert.equal(validateHttpUrl('not-a-url'), false);
});

test('create-link validation rejects reserved or malformed aliases', () => {
  assert.equal(createLinkSchema.safeParse({ originalUrl: 'https://example.com', customSlug: 'hello_42' }).success, true);
  assert.equal(createLinkSchema.safeParse({ originalUrl: 'https://example.com', customSlug: 'api' }).success, false);
  assert.equal(createLinkSchema.safeParse({ originalUrl: 'https://example.com', customSlug: 'x' }).success, false);
  assert.equal(createLinkSchema.safeParse({ originalUrl: 'javascript:alert(1)' }).success, false);
});

test('update validation requires at least one valid field', () => {
  assert.equal(updateLinkSchema.safeParse({ isActive: false }).success, true);
  assert.equal(updateLinkSchema.safeParse({}).success, false);
  assert.equal(updateLinkSchema.safeParse({ isActive: 'false' }).success, false);
});

test('API keys are random, prefixed and stored as one-way hashes', () => {
  const first = generateApiKey();
  const second = generateApiKey();
  assert.match(first, /^lsp_[A-Za-z0-9_-]{40,}$/);
  assert.notEqual(first, second);
  assert.equal(hashApiKey(first).length, 64);
  assert.notEqual(hashApiKey(first), first);
});

test('constant-time comparison handles equal and unequal inputs', () => {
  assert.equal(safeCompare('secret', 'secret'), true);
  assert.equal(safeCompare('secret', 'other'), false);
  assert.equal(safeCompare('short', 'longer'), false);
  assert.equal(safeCompare(null, 'secret'), false);
});

test('visitor identifiers are stable per salt but differ across salts', () => {
  const first = hashVisitor('127.0.0.1', 'salt-one');
  assert.equal(first, hashVisitor('127.0.0.1', 'salt-one'));
  assert.notEqual(first, hashVisitor('127.0.0.1', 'salt-two'));
  assert.equal(first.length, 64);
  assert.equal(hashVisitor('', 'salt-one'), 'unknown');
});
