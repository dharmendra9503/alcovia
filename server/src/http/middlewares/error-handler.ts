import type { ErrorRequestHandler, RequestHandler } from 'express';
import { UniqueConstraintError, ValidationError } from 'sequelize';

import type { ApiError } from '@alcovia/shared/api-types.ts';

import { AppError } from '#core/errors.ts';
import { logger } from '#core/logger.ts';

export const notFoundHandler: RequestHandler = (req, res) => {
  const body: ApiError = { error: { code: 'NOT_FOUND', message: `No route for ${req.method} ${req.path}` } };
  res.status(404).json(body);
};

/** Turns any thrown error into the standard { error: { code, message } } body. */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof AppError) {
    const body: ApiError = { error: { code: err.code, message: err.message, details: err.details } };
    res.status(err.status).json(body);
    return;
  }
  // express.json() could not read the body (not JSON, or too large).
  if (err?.type === 'entity.parse.failed' || err?.type === 'entity.too.large') {
    const body: ApiError = {
      error: {
        code: 'BAD_REQUEST',
        message: err.type === 'entity.too.large' ? 'Request too large.' : 'The request body is not valid JSON.',
      },
    };
    res.status(err.type === 'entity.too.large' ? 413 : 400).json(body);
    return;
  }
  if (err instanceof UniqueConstraintError) {
    const body: ApiError = { error: { code: 'DUPLICATE', message: 'This record already exists.' } };
    res.status(409).json(body);
    return;
  }
  if (err instanceof ValidationError) {
    const body: ApiError = { error: { code: 'VALIDATION_ERROR', message: err.message } };
    res.status(400).json(body);
    return;
  }
  logger.error('http.unhandled_error', { method: req.method, path: req.path, message: String(err?.message ?? err) });
  const body: ApiError = { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' } };
  res.status(500).json(body);
};
