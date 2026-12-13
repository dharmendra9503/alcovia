/**
 * Pure text helpers for message templates. No database: easy to test.
 */

export type TemplateVariables = Record<string, string | number>;

export class MissingTemplateVariableError extends Error {
  readonly variableName: string;
  constructor(variableName: string) {
    super(`Template needs {{${variableName}}} but no value was given`);
    this.variableName = variableName;
    this.name = 'MissingTemplateVariableError';
  }
}

const PLACEHOLDER = /\{\{(\w+)\}\}/g;

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Fills {{name}} placeholders. A missing value throws — we never send a
 * message that literally says "{{form_link}}".
 * `html: true` escapes values (a parent named <b>Ravi</b> must not inject HTML).
 */
export function fillPlaceholders(text: string, variables: TemplateVariables, options: { html?: boolean } = {}): string {
  return text.replace(PLACEHOLDER, (_match, name: string) => {
    const value = variables[name];
    if (value === undefined || value === null || value === '') throw new MissingTemplateVariableError(name);
    return options.html ? escapeHtml(String(value)) : String(value);
  });
}

/** The placeholder names a text uses, e.g. ['parent_name', 'form_link']. */
export function placeholdersIn(text: string): string[] {
  return [...new Set([...text.matchAll(PLACEHOLDER)].map(match => match[1]))];
}

/**
 * WhatsApp templates use numbered slots ({{1}}, {{2}}…) and a mapping
 * {"1": "parent_name"}. Returns the value for each slot, in slot order.
 */
export function whatsappSlotValues(
  mapping: Record<string, string>,
  variables: TemplateVariables
): Record<string, string> {
  const values: Record<string, string> = {};
  for (const slot of Object.keys(mapping).sort((a, b) => Number(a) - Number(b))) {
    const value = variables[mapping[slot]];
    if (value === undefined || value === null || value === '') throw new MissingTemplateVariableError(mapping[slot]);
    values[slot] = String(value);
  }
  return values;
}

/**
 * SMS parts the operator will bill: 160 characters for plain text (153 per part
 * when split), 70 for Unicode such as Hindi or emoji (67 per part).
 */
export function smsPartCount(text: string): number {
  // eslint-disable-next-line no-control-regex
  const isPlain = /^[\x00-\x7F£¥èéùìòÇØøÅå€]*$/.test(text);
  const [single, multi] = isPlain ? [160, 153] : [70, 67];
  const length = [...text].length;
  return length <= single ? 1 : Math.ceil(length / multi);
}
