import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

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
  // Behind Railway / any load balancer: trust the first proxy (real client IP, HTTPS).
  app.set('trust proxy', 1);
  app.use(cors({ origin: config.get('CORS_ALLOWED_ORIGINS'), credentials: true }));
  // Keep the raw body: webhook signature checks (Razorpay, Meta, SNS) need the exact bytes.
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as express.Request).rawBody = buf;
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

  if (config.get('SERVE_WEB_APP')) serveWebApp(app);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

/**
 * One address for everything (deployment): the built web app (web/dist) is
 * served here, and any other GET that isn't /api gets index.html so deep links
 * like /onboard/<token> and /admin/students/7 open the right page.
 */
function serveWebApp(app: express.Express): void {
  const webDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../web/dist');
  if (!existsSync(path.join(webDist, 'index.html'))) {
    throw new Error(`SERVE_WEB_APP is on but ${webDist}/index.html is missing — run "npm run build -w web" first`);
  }
  app.use(express.static(webDist, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
}
