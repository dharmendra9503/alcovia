import cors from 'cors';
import express from 'express';
import morgan from 'morgan';

import { config } from '#config/env.config.ts';
import { refreshClock } from '#core/refresh-clock.ts';
import { errorHandler, notFoundHandler } from '#http/middlewares/error-handler.ts';
import { apiRouter } from '#http/routes.ts';

export function createApp(): express.Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: config.get('CORS_ALLOWED_ORIGINS'), credentials: true }));
  // Keep the raw body: webhook signature checks (Razorpay, Meta, SNS) need the exact bytes.
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );
  app.use(morgan(config.get('NODE_ENV') === 'development' ? 'dev' : 'combined'));

  // Test mode: load the fast-forward offset so clock.now() matches what the worker sees.
  app.use(async (_req, _res, next) => {
    try {
      await refreshClock();
      next();
    } catch (error) {
      next(error);
    }
  });

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
