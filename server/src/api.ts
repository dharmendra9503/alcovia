import '#models/index.ts';

import { config } from '#config/env.config.ts';
import { logger } from '#core/logger.ts';
import sequelize from '#database/index.ts';
import { createApp } from '#http/app.ts';

/**
 * START 1 — the API server (npm run dev:api).
 * Receives webhooks and requests, saves to MySQL, schedules jobs.
 * It never sends messages itself: the worker does.
 */
await sequelize.authenticate();
logger.info('api.database_connected', { database: config.get('DB_NAME') });

const port = config.get('PORT');
const server = createApp().listen(port, () => {
  logger.info('api.started', { url: `http://localhost:${port}/api/health`, testMode: config.get('TEST_MODE') });
});

const shutdown = (signal: string) => {
  logger.info('api.stopping', { signal });
  server.close(async () => {
    await sequelize.close();
    process.exit(0);
  });
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
