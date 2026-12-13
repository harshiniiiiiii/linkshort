const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const YAML = require('yaml');
const swaggerUi = require('swagger-ui-express');
const config = require('./config/env');
const apiRoutes = require('./routes/apiRoutes');
const { redirectLink } = require('./controllers/linkController');
const { rateLimit } = require('./middleware/rateLimit');

function createApp() {
  const app = express();
  app.set('trust proxy', config.trustProxy ? 1 : false);
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: config.corsOrigins, methods: ['GET', 'POST', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'x-api-key', 'x-admin-key'] }));
  app.use(express.json({ limit: '20kb' }));
  app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));
  app.use(rateLimit());

  app.get('/health', (req, res) => res.json({ status: 'ok', service: 'linkshort-pro-api', timestamp: new Date().toISOString() }));

  const openApiPath = path.join(__dirname, '..', 'openapi.yaml');
  const openApiSpec = YAML.parse(fs.readFileSync(openApiPath, 'utf8'));
  app.get('/openapi.json', (req, res) => res.json(openApiSpec));
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { explorer: true }));

  app.use('/api/v1', apiRoutes);
  app.get('/r/:slug', redirectLink);

  app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } }));
  app.use((error, req, res, next) => {
    console.error(error);
    if (res.headersSent) return next(error);
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON.' } });
    }
    return res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'Something went wrong. Please retry.' } });
  });

  return app;
}

module.exports = { createApp };
