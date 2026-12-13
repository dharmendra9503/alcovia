/**
 * Shapes of API requests and responses shared by server and web.
 * Every module adds its types here as it is built.
 */

/** Standard error body returned by the server's error handler. */
export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/** GET /api/health */
export interface HealthResponse {
  status: 'ok';
  database: 'connected';
  serverTimeUtc: string;
  /** clock.now() — differs from serverTimeUtc when the test clock is fast-forwarded. */
  appTimeUtc: string;
  appTimeIst: string;
  testMode: boolean;
}

// ── Staff login (modules/auth) ───────────────────────────────────────────────

/** POST /api/auth/login */
export interface LoginRequest {
  email: string;
  password: string;
}

/** The logged-in staff member, as the web app sees them. */
export interface StaffSummary {
  id: number;
  name: string;
  email: string;
  role: 'ADMIN' | 'CRO' | 'MENTOR';
}

/** POST /api/auth/login and GET /api/auth/me */
export interface SessionResponse {
  staff: StaffSummary;
}
