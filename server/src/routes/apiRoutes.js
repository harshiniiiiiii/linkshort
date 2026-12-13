const express = require('express');
const { requireApiKey, requireAdminKey } = require('../middleware/auth');
const { createApiKey, revokeApiKey } = require('../controllers/apiKeyController');
const {
  createLink, listLinks, updateLink, deleteLink, getLinkAnalytics, getDashboardSummary,
} = require('../controllers/linkController');

const router = express.Router();

router.post('/api-keys', requireAdminKey, createApiKey);
router.delete('/api-keys/:id', requireAdminKey, revokeApiKey);
router.use(requireApiKey);
router.post('/links', createLink);
router.get('/links', listLinks);
router.get('/links/:id/analytics', getLinkAnalytics);
router.patch('/links/:id', updateLink);
router.delete('/links/:id', deleteLink);
router.get('/dashboard/summary', getDashboardSummary);

module.exports = router;
