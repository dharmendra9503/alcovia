import type { StudentModel } from '#models/Student.ts';

import type { SendNotificationPayload } from './send-payload.ts';

/**
 * Runs once a message is accepted by the provider. Phase 3's reminders plug in
 * here (schedule the next reminder from the real send time — A56).
 */
export async function runAfterSend(_values: {
  payload: SendNotificationPayload;
  student: StudentModel;
  sentAt: Date;
}): Promise<void> {}
