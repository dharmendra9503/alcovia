import { createHash, randomBytes } from 'crypto';

/**
 * Secure link tokens (parent form links, APK download links).
 * The token goes in the URL; only its SHA-256 hash is stored, so a database
 * leak does not expose working links (A15).
 */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
