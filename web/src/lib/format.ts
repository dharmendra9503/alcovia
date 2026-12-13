/** Dates are stored in UTC; staff read them in IST. */
const istDateTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  // Seconds: several jobs and messages often happen in the same minute; this keeps their order readable.
  second: '2-digit',
  hour12: true,
});

export function formatIst(iso: string | null | undefined): string {
  if (!iso) return '—';
  // en-IN writes "pm"; AM/PM reads better next to the seconds.
  return `${istDateTime.format(new Date(iso)).replace(/\b(am|pm)\b/, match => match.toUpperCase())} IST`;
}

/** "in 3 h", "5 min ago" — relative to `now` (pass the app clock when fast-forwarded). */
export function formatRelative(iso: string, now: Date = new Date()): string {
  const minutes = Math.round((new Date(iso).getTime() - now.getTime()) / 60_000);
  const abs = Math.abs(minutes);
  const amount = abs < 60 ? `${abs} min` : abs < 48 * 60 ? `${Math.round(abs / 60)} h` : `${Math.round(abs / 1440)} d`;
  if (abs === 0) return 'now';
  return minutes > 0 ? `in ${amount}` : `${amount} ago`;
}
