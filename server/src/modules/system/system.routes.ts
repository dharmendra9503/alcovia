import { Router } from 'express';
import { formatInTimeZone } from 'date-fns-tz';

import type { HealthResponse } from '@alcovia/shared/api-types.ts';

import { config } from '#config/env.config.ts';
import { clock } from '#core/clock.ts';
import sequelize from '#database/index.ts';

export const systemRouter = Router();

/** GET /api/health — is the API up, is the database reachable, what time does the app think it is. */
systemRouter.get('/health', async (_req, res) => {
  await sequelize.query('SELECT 1');
  const appNow = clock.now();
  const body: HealthResponse = {
    status: 'ok',
    database: 'connected',
    serverTimeUtc: clock.realNow().toISOString(),
    appTimeUtc: appNow.toISOString(),
    appTimeIst: formatInTimeZone(appNow, 'Asia/Kolkata', "yyyy-MM-dd HH:mm:ss 'IST'"),
    testMode: config.get('TEST_MODE'),
  };
  res.json(body);
});
