/**
 * Helpers for raw SQL (sequelize.query).
 *
 * Why sqlUtc(): Sequelize's model queries respect `timezone: '+00:00'`, but a
 * Date passed as a raw-query replacement is written in the Node process's
 * LOCAL time (IST on a developer laptop) — 5½ hours off. Every date in a raw
 * query must go through sqlUtc().
 */
export function sqlUtc(date: Date): string {
  return date.toISOString().slice(0, 23).replace('T', ' ');
}

/** A LIKE pattern that matches `text` anywhere, with % and _ in the text treated literally. */
export function likeContains(text: string): string {
  return `%${text.replace(/[\\%_]/g, char => `\\${char}`)}%`;
}
