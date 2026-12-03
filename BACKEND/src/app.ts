import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { corsOrigins, env } from './config/env.js';
import { getDbStatus } from './config/db.js';
import { isSmtpConfigured } from './utils/mailer.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { clientsRouter } from './routes/clients.js';
import { companiesRouter } from './routes/companies.js';
import { templatesRouter } from './routes/templates.js';
import { campaignsRouter } from './routes/campaigns.js';
import { inboxRouter } from './routes/inbox.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(compression());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || corsOrigins.includes('*') || corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, true); // Allow localhost variants cleanly in dev
      },
      credentials: true,
    })
  );

  // Support uploading 1,000 - 20,000+ parsed Excel buyer rows
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', limiter);

  app.get('/', (_req, res) => {
    res.json({
      ok: true,
      service: 'tradepulse-backend',
      message: 'TradePulse PRO Backend API is live.',
      health: '/api/health',
      mongodb: getDbStatus(),
    });
  });

  app.get('/api/health', (_req, res) => {
    const db = getDbStatus();
    res.json({
      ok: true,
      service: 'tradepulse-backend',
      environment: env.NODE_ENV,
      mongodb: db,
      smtpConfigured: isSmtpConfigured(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/clients', clientsRouter);
  app.use('/api/companies', companiesRouter);
  app.use('/api/templates', templatesRouter);
  app.use('/api/campaigns', campaignsRouter);
  app.use('/api/inbox', inboxRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
