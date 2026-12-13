import path from 'path';
import { fileURLToPath } from 'url';

import dotenv from 'dotenv';

/**
 * Loads server/.env and exposes every setting through `config.get('KEY')`.
 * Same pattern as the ripero backend: one typed object, sensible defaults,
 * and the app stops at start-up if a required value is missing.
 *
 * Only infrastructure lives here (ports, DB, secrets, URLs). Business rules that
 * admins change (reminder interval, quiet hours, channel order…) live in the
 * `system_settings` table instead.
 */

// server/src/config → server/
const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../');

const result = dotenv.config({ path: path.join(serverRoot, '.env'), quiet: true });
const errorCode = result.error ? (result.error as Error & { code?: string }).code : undefined;
if (result.error && errorCode !== 'ENOENT') {
  console.warn('⚠️ Failed to load server/.env:', result.error);
}

process.env.NODE_ENV = process.env.NODE_ENV || 'development';

const bool = (value: string | undefined, fallback: boolean) =>
  value === undefined || value === '' ? fallback : value.toLowerCase() === 'true';

const _config = {
  PORT: +(process.env.PORT || 4000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  TEST_MODE: bool(process.env.TEST_MODE, false),
  // A public demo (e.g. the take-home on Railway): production settings, but the demo tools
  // (simulators, fast-forward clock) stay on. Never set this for real students.
  DEMO_DEPLOYMENT: bool(process.env.DEMO_DEPLOYMENT, false),
  // Serve the built web app (web/dist) from this API, so the panel, the parent form and the
  // API share one address (no cross-site cookies, no CORS).
  SERVE_WEB_APP: bool(process.env.SERVE_WEB_APP, false),
  // 'lax' when the web app is on the same site as the API; 'none' if it is on another domain.
  COOKIE_SAME_SITE: (process.env.COOKIE_SAME_SITE || 'lax') as 'lax' | 'none' | 'strict',

  WEB_BASE_URL: process.env.WEB_BASE_URL || 'http://localhost:5173',
  // Where the Android APK is downloaded from (S3 / CDN in production). Demo: a page in the web app.
  APK_DOWNLOAD_URL: process.env.APK_DOWNLOAD_URL || 'http://localhost:5173/app-download/demo-apk',
  // Test mode: the one-time code the student-app simulator accepts (real: an SMS OTP).
  DEMO_STUDENT_OTP: process.env.DEMO_STUDENT_OTP || '123456',
  API_BASE_URL: process.env.API_BASE_URL || 'http://localhost:4000',
  CORS_ALLOWED_ORIGINS: (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean),

  // Database
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: +(process.env.DB_PORT || 3306),
  DB_USER: process.env.DB_USER,
  DB_PASSWORD: process.env.DB_PASSWORD || '',
  DB_NAME: process.env.DB_NAME,
  DB_POOL_MAX: +(process.env.DB_POOL_MAX || 10),
  DB_POOL_MIN: +(process.env.DB_POOL_MIN || 1),
  DB_POOL_ACQUIRE: +(process.env.DB_POOL_ACQUIRE || 30000),
  DB_POOL_IDLE: +(process.env.DB_POOL_IDLE || 10000),
  DB_POOL_EVICT: +(process.env.DB_POOL_EVICT || 1000),

  // Worker
  WORKER_POLL_INTERVAL_MS: +(process.env.WORKER_POLL_INTERVAL_MS || 2000),
  WORKER_BATCH_SIZE: +(process.env.WORKER_BATCH_SIZE || 10),
  WORKER_JOB_LOCK_MINUTES: +(process.env.WORKER_JOB_LOCK_MINUTES || 5),

  // Auth
  ACCESS_TOKEN_SECRET: process.env.ACCESS_TOKEN_SECRET,
  ACCESS_TOKEN_EXPIRES_IN: process.env.ACCESS_TOKEN_EXPIRES_IN || '12h',
  // Signs parent form / app links (core/token.ts). Changing it invalidates every link.
  LINK_TOKEN_SECRET: process.env.LINK_TOKEN_SECRET,

  // Providers
  NOTIFICATION_PROVIDER_MODE: (process.env.NOTIFICATION_PROVIDER_MODE || 'mock') as 'mock' | 'live',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET,
  MSG91_AUTH_KEY: process.env.MSG91_AUTH_KEY || null,
  MSG91_SENDER_ID: process.env.MSG91_SENDER_ID || 'ALCOVA',
  WHATSAPP_PHONE_NUMBER_ID: process.env.WHATSAPP_PHONE_NUMBER_ID || null,
  WHATSAPP_ACCESS_TOKEN: process.env.WHATSAPP_ACCESS_TOKEN || null,
  WHATSAPP_APP_SECRET: process.env.WHATSAPP_APP_SECRET || null,
  AWS_SES_REGION: process.env.AWS_SES_REGION || null,
  AWS_SES_ACCESS_KEY_ID: process.env.AWS_SES_ACCESS_KEY_ID || null,
  AWS_SES_SECRET_ACCESS_KEY: process.env.AWS_SES_SECRET_ACCESS_KEY || null,
  MAIL_FROM_ADDRESS: process.env.MAIL_FROM_ADDRESS || 'onboarding@alcovia.com',

  // LLM (optional)
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || null,
};

/*
 * Production safety: refuse to start with test tools switched on or with a
 * weak token secret.
 */
if (_config.NODE_ENV === 'production') {
  const problems: string[] = [];
  if (_config.TEST_MODE && !_config.DEMO_DEPLOYMENT) {
    problems.push('TEST_MODE must be false (or set DEMO_DEPLOYMENT=true for a public demo)');
  }
  if ((_config.ACCESS_TOKEN_SECRET || '').length < 32)
    problems.push('ACCESS_TOKEN_SECRET must be at least 32 characters');
  if ((_config.LINK_TOKEN_SECRET || '').length < 32) problems.push('LINK_TOKEN_SECRET must be at least 32 characters');
  if (problems.length > 0) {
    console.error(`❌ Refusing to start in production: ${problems.join('; ')}`);
    process.exit(1);
  }
}

export const config = {
  get<K extends keyof typeof _config>(key: K): NonNullable<(typeof _config)[K]> | Extract<(typeof _config)[K], null> {
    const value = _config[key];
    if (value === undefined) {
      console.error(`❌ The ${key} variable was not found. Add it to server/.env (see .env.example).`);
      process.exit(1);
    }
    return value as NonNullable<(typeof _config)[K]>;
  },
};
