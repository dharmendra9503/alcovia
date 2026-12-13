import { config } from '#config/env.config.ts';
import { deriveLinkToken } from '#core/token.ts';

/**
 * The app link in messages ({{app_link}}). It opens OUR download page, not the
 * APK: WhatsApp and email scanners open links to build previews, so only a real
 * tap on "Download" records app_downloaded_at (A76). Signed with the student id,
 * so it needs no table and can be rebuilt for every reminder.
 */
export function buildAppLinkUrl(studentId: number): string {
  return `${config.get('WEB_BASE_URL')}/app/${studentId}/${deriveLinkToken('app-download-link', studentId)}`;
}
