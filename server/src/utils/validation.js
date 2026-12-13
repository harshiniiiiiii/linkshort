const { z } = require('zod');

const slugPattern = /^[a-zA-Z0-9_-]{3,32}$/;
const reservedSlugs = new Set(['api', 'docs', 'health', 'openapi', 'r', 'admin', 'login', 'logout']);

function validateHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

const createLinkSchema = z.object({
  originalUrl: z.string().trim().min(1).max(2048).refine(validateHttpUrl, 'Must be a valid http or https URL.'),
  customSlug: z.string().trim().regex(slugPattern, 'Slug must be 3–32 letters, numbers, underscores or hyphens.')
    .refine((value) => !reservedSlugs.has(value.toLowerCase()), 'That slug is reserved.')
    .optional(),
  expiresAt: z.string().datetime({ offset: true }).optional().nullable(),
}).strict();

const updateLinkSchema = z.object({
  originalUrl: z.string().trim().min(1).max(2048).refine(validateHttpUrl, 'Must be a valid http or https URL.').optional(),
  expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
  isActive: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update.');

const createApiKeySchema = z.object({
  label: z.string().trim().min(1).max(80),
}).strict();

module.exports = {
  slugPattern,
  reservedSlugs,
  validateHttpUrl,
  createLinkSchema,
  updateLinkSchema,
  createApiKeySchema,
};
