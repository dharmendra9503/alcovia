import { hostname } from 'os';

import '#models/index.ts';

import { config } from '#config/env.config.ts';
import { clock } from '#core/clock.ts';
import { logger } from '#core/logger.ts';
import { refreshClock } from '#core/refresh-clock.ts';
import sequelize from '#database/index.ts';
import { ensureDailyEngagementCheckScheduled } from '#modules/engagement/handlers/daily-engagement-check.handler.ts';
import { ensureRecoverStuckSendsScheduled } from '#modules/notifications/handlers/recover-stuck-sends.handler.ts';
import { runDueJobs } from '#modules/scheduler/job-runner.ts';

/**
 * START 2 — the job worker (npm run dev:worker).
 *
 * Every WORKER_POLL_INTERVAL_MS it:
 *   1. refreshes the test clock offset,
 *   2. checks the is_automation_enabled master switch,
 *   3. claims due jobs with SELECT … FOR UPDATE SKIP LOCKED,
 *   4. runs each job's handler (modules/scheduler/job-runner.ts).
 * When a tick finds a full batch it runs again straight away instead of waiting.
 * Several workers can run side by side: SKIP LOCKED keeps them off each other's jobs.
 */
export const WORKER_ID = `${hostname()}:${process.pid}`;

await sequelize.authenticate();
await refreshClock();
await ensureRecurringJobs();
logger.info('worker.started', { workerId: WORKER_ID, pollIntervalMs: config.get('WORKER_POLL_INTERVAL_MS') });

let stopping = false;
let ticks = 0;

/**
 * Recurring system jobs (stuck-send check, daily study check) reschedule themselves.
 * This makes sure one of each exists — at start, and again every ~2 minutes, so
 * they come back on their own if they were removed (a database reset, a manual
 * delete) without needing a worker restart. Each check is one cheap COUNT.
 */
async function ensureRecurringJobs(): Promise<void> {
  await ensureRecoverStuckSendsScheduled(clock.now());
  await ensureDailyEngagementCheckScheduled(clock.now());
}

async function tick(): Promise<number> {
  await refreshClock();
  ticks += 1;
  if (ticks % 60 === 0) await ensureRecurringJobs();
  const jobsRun = await runDueJobs(WORKER_ID);
  // Heartbeat every ~30 ticks so the log shows the worker is alive and which time it sees.
  if (ticks % 30 === 1) {
    logger.info('worker.heartbeat', { appTimeUtc: clock.now().toISOString(), offsetSeconds: clock.offsetSeconds() });
  }
  return jobsRun;
}

async function loop(): Promise<void> {
  while (!stopping) {
    let jobsRun = 0;
    try {
      jobsRun = await tick();
    } catch (error) {
      logger.error('worker.tick_failed', { message: error instanceof Error ? error.message : String(error) });
    }
    // A full batch means more may be waiting: go again at once. Otherwise sleep.
    if (jobsRun < config.get('WORKER_BATCH_SIZE')) {
      await new Promise(resolve => setTimeout(resolve, config.get('WORKER_POLL_INTERVAL_MS')));
    }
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
