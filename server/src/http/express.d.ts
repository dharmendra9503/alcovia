import type { StaffSummary } from '@alcovia/shared/api-types.ts';

/**
 * `req.rawBody` is kept for webhook signature checks.
 * `req.staff` is set by the requireStaff middleware (http/middlewares/require-staff.ts)
 * on every route that needs a logged-in staff member.
 */
declare global {
  namespace Express {
    interface Request {
      staff?: StaffSummary;
      /** Exact request bytes, kept by express.json() in http/app.ts for webhook signature checks. */
      rawBody?: Buffer;
    }
  }
}

export {};
