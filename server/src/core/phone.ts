/**
 * Indian mobile numbers, stored in one format: E.164 "+91XXXXXXXXXX".
 * Payment notes and admin forms arrive in many shapes ("98765 43210",
 * "+91-98765-43210", "09876543210"); normalising once lets us match the same
 * parent across enrollments and send to providers without surprises.
 */
export function normalizeIndianMobile(input: string | null | undefined): string | null {
  if (!input) return null;
  let digits = input.replace(/[\s\-().]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;

  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);

  // Indian mobile numbers are 10 digits and start with 6, 7, 8 or 9.
  if (!/^[6-9]\d{9}$/.test(digits)) return null;
  return `+91${digits}`;
}
