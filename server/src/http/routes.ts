import { Router } from 'express';

import { authRouter } from '#modules/auth/auth.routes.ts';
import { systemRouter } from '#modules/system/system.routes.ts';

/**
 * Registers every module's router under /api.
 * Adding a module: create modules/<name>/<name>.routes.ts and mount it here.
 */
export const apiRouter = Router();

apiRouter.use(systemRouter);
apiRouter.use(authRouter);
