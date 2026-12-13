import type { ApiError } from '@alcovia/shared/api-types.ts';

/**
 * The only place the web app talks to the server.
 * Every page calls api.get / api.post and gets typed data or an ApiRequestError.
 *
 * Built on fetch (no axios): this one wrapper adds what we need — JSON in/out,
 * an error on 4xx/5xx with our server's { error: { code, message } } body, a
 * timeout, and cookies for the staff login.
 */
// Local development: the API runs on its own port. A production build is served by the API
// itself (SERVE_WEB_APP), so the same address + /api is right — no build variable needed.
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.DEV ? 'http://localhost:4000/api' : '/api');
const TIMEOUT_MS = 15_000;

/** Called on any 401 (session expired or logged out elsewhere). Set by AuthProvider. */
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, body: ApiError | null, fallbackMessage?: string) {
    super(body?.error.message ?? fallbackMessage ?? `Request failed (${status})`);
    this.status = status;
    this.code = body?.error.code ?? 'UNKNOWN';
    this.details = body?.error.details;
  }
}

/** Staff pages use the login cookie; the student-app simulator sends the app's bearer token instead. */
interface RequestOptions {
  bearerToken?: string;
}

async function request<T>(method: string, path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.bearerToken) headers.Authorization = `Bearer ${options.bearerToken}`;
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'include',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
    throw new ApiRequestError(0, null, timedOut ? 'The server took too long to answer.' : 'Cannot reach the server.');
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  // A student-app 401 must not log the staff member out of the admin panel.
  if (response.status === 401 && onUnauthorized && !options.bearerToken) onUnauthorized();
  if (!response.ok) throw new ApiRequestError(response.status, data as ApiError | null);
  return data as T;
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('POST', path, body ?? {}, options),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('PUT', path, body ?? {}, options),
  delete: <T>(path: string, options?: RequestOptions) => request<T>('DELETE', path, undefined, options),
};
