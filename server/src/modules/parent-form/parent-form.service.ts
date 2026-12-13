import { addDays } from 'date-fns';
import type { Transaction } from 'sequelize';

import { SETTING_KEYS } from '@alcovia/shared/settings.ts';

import { config } from '#config/env.config.ts';
import { clock } from '#core/clock.ts';
import { deriveLinkToken, generateToken, hashToken } from '#core/token.ts';
import type { ParentFormLinkModel } from '#models/ParentFormLink.ts';
import { getSetting } from '#modules/settings/settings.service.ts';

import {
  findActiveFormLink,
  findFormSubmission,
  findLatestFormLink,
  insertFormLink,
  setFormLinkTokenHash,
} from './parent-form.repository.ts';

/**
 * Parent form links: /onboard/<token> in the web app.
 * - expire after `parent_form_link_expiry_days` (A14, read only here)
 * - every reminder reuses the same link until it expires, then a new one is made (A15)
 * - single use: submitting the form sets used_at (A16, Phase 4)
 */

export function buildFormLinkUrl(linkId: number): string {
  return `${config.get('WEB_BASE_URL')}/onboard/${deriveLinkToken('parent-form-link', linkId)}`;
}

/**
 * Creates a new link. The token is derived from the row id, so the row is
 * saved first (with a throwaway hash) and then given its real hash — both in
 * the caller's transaction, so nobody ever sees the throwaway value.
 */
export async function createFormLink(studentId: number, transaction: Transaction): Promise<ParentFormLinkModel> {
  const expiryDays = await getSetting(SETTING_KEYS.PARENT_FORM_LINK_EXPIRY_DAYS, transaction);
  const link = await insertFormLink(
    { studentId, tokenHash: hashToken(generateToken()), expiresAt: addDays(clock.now(), expiryDays) },
    transaction
  );
  const tokenHash = hashToken(deriveLinkToken('parent-form-link', link.id));
  await setFormLinkTokenHash(link.id, tokenHash, transaction);
  link.token_hash = tokenHash;
  return link;
}

/** The link to put in a message: the current one, or a fresh one if it expired (A15). */
export async function getOrCreateActiveFormLink(
  studentId: number,
  transaction: Transaction
): Promise<{ link: ParentFormLinkModel; url: string }> {
  const link =
    (await findActiveFormLink(studentId, clock.now(), transaction)) ?? (await createFormLink(studentId, transaction));
  return { link, url: buildFormLinkUrl(link.id) };
}

/** For the admin panel: the latest link and whether it still works. */
export async function describeLatestFormLink(studentId: number) {
  const link = await findLatestFormLink(studentId);
  if (!link) return null;
  const isActive = !link.used_at && !link.revoked_at && link.expires_at > clock.now();
  return {
    url: buildFormLinkUrl(link.id),
    expiresAt: link.expires_at.toISOString(),
    usedAt: link.used_at ? link.used_at.toISOString() : null,
    isActive,
  };
}

/** For the admin panel: the parent's answers, once submitted. */
export async function describeFormSubmission(studentId: number) {
  const submission = await findFormSubmission(studentId);
  if (!submission) return null;
  return { submittedAt: submission.created_at.toISOString(), answers: submission.form_answers };
}
