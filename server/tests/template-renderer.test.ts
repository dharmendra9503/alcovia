import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  fillPlaceholders,
  MissingTemplateVariableError,
  placeholdersIn,
  smsPartCount,
  whatsappSlotValues,
} from '#modules/templates/template-renderer.ts';

describe('template renderer (templates/template-renderer.ts)', () => {
  it('fills placeholders', () => {
    assert.equal(
      fillPlaceholders('Hi {{parent_name}}, open {{form_link}}', { parent_name: 'Meera', form_link: 'https://x/y' }),
      'Hi Meera, open https://x/y'
    );
  });

  it('refuses to send a message with an unfilled placeholder', () => {
    assert.throws(() => fillPlaceholders('Open {{form_link}}', {}), MissingTemplateVariableError);
    assert.throws(() => fillPlaceholders('Open {{form_link}}', { form_link: '' }), MissingTemplateVariableError);
  });

  it('escapes values in email HTML', () => {
    assert.equal(
      fillPlaceholders('<p>Hi {{name}}</p>', { name: '<b>Ravi</b>' }, { html: true }),
      '<p>Hi &lt;b&gt;Ravi&lt;/b&gt;</p>'
    );
  });

  it('lists the placeholders a text needs', () => {
    assert.deepEqual(placeholdersIn('{{a}} {{b}} {{a}}'), ['a', 'b']);
  });

  it('maps WhatsApp numbered slots to values', () => {
    assert.deepEqual(
      whatsappSlotValues({ 2: 'form_link', 1: 'parent_name' }, { parent_name: 'Meera', form_link: 'L' }),
      {
        1: 'Meera',
        2: 'L',
      }
    );
  });

  it('counts billable SMS parts', () => {
    assert.equal(smsPartCount('a'.repeat(160)), 1);
    assert.equal(smsPartCount('a'.repeat(161)), 2);
    assert.equal(smsPartCount('नमस्ते'.repeat(12)), 2);
  });
});
