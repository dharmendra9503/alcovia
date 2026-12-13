import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';

import { config } from '#config/env.config.ts';

/**
 * Secure link tokens (parent form links, APK download links).
 *
 * The token goes in the URL; only its SHA-256 hash is stored, so a database
 * leak alone does not expose working links.
 *
 * Link tokens are DERIVED, not random: token = HMAC(LINK_TOKEN_SECRET, "<purpose>:<row id>").
 * Why: every reminder must carry the SAME link until it expires (A14), and the
 * sender has to rebuild that link later without the token ever being stored.
 * Anyone with the database but not the secret still cannot build a link;
 * rotating the secret invalidates every link at once.
 */
export type LinkTokenPurpose = 'parent-form-link' | 'app-download-link';

export function deriveLinkToken(purpose: LinkTokenPurpose, rowId: number): string {
  return createHmac('sha256', config.get('LINK_TOKEN_SECRET')).update(`${purpose}:${rowId}`).digest('base64url');
}

/** Checks a derived token in constant time (no timing hint about how much matched). */
export function isValidLinkToken(purpose: LinkTokenPurpose, rowId: number, token: string): boolean {
  const expected = Buffer.from(deriveLinkToken(purpose, rowId));
  const received = Buffer.from(token);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

/** Random token, for values that are shown once and never rebuilt. */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
