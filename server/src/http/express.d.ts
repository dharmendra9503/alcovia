import type { StaffSummary } from '@alcovia/shared/api-types.ts';

/**
 * `req.staff` is set by the requireStaff middleware (http/middlewares/require-staff.ts)
 * on every route that needs a logged-in staff member.
 */
declare global {
  namespace Express {
    interface Request {
      staff?: StaffSummary;
    }
  }
}

export {};
