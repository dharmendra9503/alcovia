import type { RequestHandler } from 'express';

import { config } from '#config/env.config.ts';
import { notFound } from '#core/errors.ts';

/** Demo-only routes (simulators, fast-forward) answer 404 unless TEST_MODE=true. */
export const requireTestMode: RequestHandler = (_req, _res, next) => {
  next(config.get('TEST_MODE') ? undefined : notFound());
};
