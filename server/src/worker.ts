import { hostname } from 'os';

import '#models/index.ts';

import { config } from '#config/env.config.ts';
import { clock } from '#core/clock.ts';
import { logger } from '#core/logger.ts';
import { refreshClock } from '#core/refresh-clock.ts';
import sequelize from '#database/index.ts';

/**
 * START 2 — the job worker (npm run dev:worker).
 *
 * Every WORKER_POLL_INTERVAL_MS it will:
 *   1. refresh the test clock offset,
 *   2. check the is_automation_enabled master switch,
 *   3. claim due jobs with SELECT … FOR UPDATE SKIP LOCKED,
 *   4. run each job's handler.
 * Steps 2–4 arrive in Phase 2–3 (modules/scheduler). Phase 1 only proves the
 * loop, the database connection and the clock work.
 */
export const WORKER_ID = `${hostname()}:${process.pid}`;

await sequelize.authenticate();
logger.info('worker.started', { workerId: WORKER_ID, pollIntervalMs: config.get('WORKER_POLL_INTERVAL_MS') });

let stopping = false;
let ticks = 0;

async function tick(): Promise<void> {
  await refreshClock();
  ticks += 1;
  // Heartbeat every ~30 ticks so the log shows the worker is alive and which time it sees.
  if (ticks % 30 === 1) {
    logger.info('worker.heartbeat', { appTimeUtc: clock.now().toISOString(), offsetSeconds: clock.offsetSeconds() });
  }
}

async function loop(): Promise<void> {
  while (!stopping) {
    try {
      await tick();
    } catch (error) {
      logger.error('worker.tick_failed', { message: error instanceof Error ? error.message : String(error) });
    }
    await new Promise(resolve => setTimeout(resolve, config.get('WORKER_POLL_INTERVAL_MS')));
  }
  await sequelize.close();
  logger.info('worker.stopped', { workerId: WORKER_ID });
  process.exit(0);
}

const shutdown = (signal: string) => {
  logger.info('worker.stopping', { signal });
  stopping = true;
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

void loop();
