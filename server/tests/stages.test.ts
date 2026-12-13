import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { STAGES, canMove } from '@alcovia/shared/stages.ts';

describe('stage moves (shared/src/stages.ts)', () => {
  it('allows the normal forward flow, one step at a time', () => {
    assert.ok(canMove(STAGES.PARENT_FORM_PENDING, STAGES.APP_INSTALL_PENDING));
    assert.ok(canMove(STAGES.APP_INSTALL_PENDING, STAGES.IN_APP_ONBOARDING));
    assert.ok(canMove(STAGES.IN_APP_ONBOARDING, STAGES.ACTIVE));
  });

  it('blocks skipping a stage and moving backwards', () => {
    assert.equal(canMove(STAGES.PARENT_FORM_PENDING, STAGES.IN_APP_ONBOARDING), false);
    assert.equal(canMove(STAGES.ACTIVE, STAGES.PARENT_FORM_PENDING), false);
  });

  it('allows closing from any open stage, and nothing after closing', () => {
    for (const stage of [
      STAGES.PARENT_FORM_PENDING,
      STAGES.APP_INSTALL_PENDING,
      STAGES.IN_APP_ONBOARDING,
      STAGES.ACTIVE,
    ]) {
      assert.ok(canMove(stage, STAGES.CLOSED));
    }
    assert.equal(canMove(STAGES.CLOSED, STAGES.ACTIVE), false);
  });
});
