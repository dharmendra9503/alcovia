import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

import type { AttentionResponse, PipelineResponse } from '@alcovia/shared/api-types.ts';
import { CHANNEL_LABELS, describeJob, RECIPIENT_LABELS } from '@alcovia/shared/plain-words.ts';
import { SETTING_KEYS } from '@alcovia/shared/settings.ts';
import { STAGE_LABELS, STAGE_LIST, STAGES, isStage } from '@alcovia/shared/stages.ts';
import { ESCALATION_REASON_LABELS, type EscalationReason } from '@alcovia/shared/statuses.ts';

import { clock } from '#core/clock.ts';
import { getSetting } from '#modules/settings/settings.service.ts';

import {
  countSince,
  countStudentsByStage,
  listFailedEnrollments,
  listFailedJobs,
  listOpenEscalations,
  listUnconfirmedMessages,
} from './admin.repository.ts';

const DAY_MS = 86_400_000;
const iso = (value: Date | string) => new Date(value).toISOString();

/**
 * Pipeline: how many students are in each stage, and how many of them are
 * stuck (in a waiting stage for over a day), escalated or paused.
 */
export async function getPipeline(croId?: number): Promise<PipelineResponse> {
  const now = clock.now();
  const rows = await countStudentsByStage({ croId, olderThan: new Date(now.getTime() - DAY_MS) });
  const byStage = new Map(rows.map(row => [row.stage, row]));
  const startOfTodayIst = fromZonedTime(
    `${formatInTimeZone(now, 'Asia/Kolkata', 'yyyy-MM-dd')}T00:00:00`,
    'Asia/Kolkata'
  );
  const today = await countSince({ since: startOfTodayIst, croId });

  return {
    stages: STAGE_LIST.map(stage => {
      const row = byStage.get(stage);
      const isWaitingStage = stage !== STAGES.ACTIVE && stage !== STAGES.CLOSED;
      return {
        stage,
        label: STAGE_LABELS[stage],
        count: Number(row?.student_count ?? 0),
        waitingOverADay: isWaitingStage ? Number(row?.waiting_over_a_day ?? 0) : 0,
        withOpenEscalation: Number(row?.with_open_escalation ?? 0),
        paused: Number(row?.paused ?? 0),
        oldestEnteredAt: row?.oldest_entered_at ? iso(row.oldest_entered_at) : null,
      };
    }),
    totals: {
      students: rows.reduce((sum, row) => sum + Number(row.student_count), 0),
      enrolledToday: Number(today.enrolled),
      activeToday: Number(today.activated),
    },
  };
}

/**
 * Needs attention: one list of everything waiting for a person.
 * An escalation still OPEN after 24 hours is "overdue" (A74).
 */
export async function getAttention(croId?: number): Promise<AttentionResponse> {
  const now = clock.now();
  const [escalations, failedJobs, unconfirmed, failedEnrollments, automationEnabled] = await Promise.all([
    listOpenEscalations(croId),
    listFailedJobs(croId),
    listUnconfirmedMessages(croId),
    croId ? Promise.resolve([]) : listFailedEnrollments(),
    getSetting(SETTING_KEYS.IS_AUTOMATION_ENABLED),
  ]);

  const response: AttentionResponse = {
    automationEnabled,
    escalations: escalations.map(row => ({
      id: row.id,
      studentId: row.student_id,
      studentName: row.student_name,
      croName: row.cro_name,
      title: ESCALATION_REASON_LABELS[row.escalation_reason as EscalationReason] ?? row.escalation_reason,
      detail: isStage(row.stage_at_escalation) ? `In ${STAGE_LABELS[row.stage_at_escalation]}` : null,
      at: iso(row.created_at),
      isOverdue: now.getTime() - new Date(row.created_at).getTime() > DAY_MS,
    })),
    failedJobs: failedJobs.map(row => ({
      id: row.id,
      studentId: row.student_id,
      studentName: row.student_name,
      croName: row.cro_name,
      title: `Did not work: ${lowerFirst(describeJob(row.job_type, parseJson(row.job_payload)))}`,
      detail: row.last_error,
      at: iso(row.updated_at),
    })),
    unconfirmedMessages: unconfirmed.map(row => ({
      id: row.id,
      studentId: row.student_id,
      studentName: row.student_name,
      croName: row.cro_name,
      title: `${CHANNEL_LABELS[row.channel] ?? row.channel} to ${RECIPIENT_LABELS[row.recipient_type] ?? 'someone'} (${row.recipient_address}): did it go out?`,
      detail: row.failure_reason,
      at: iso(row.updated_at),
    })),
    failedEnrollments: failedEnrollments.map(row => ({
      id: row.id,
      studentId: null,
      studentName: null,
      croName: null,
      title: `${row.source_name} (${row.source_reference_id}) could not start onboarding`,
      detail: row.processing_error,
      at: iso(row.created_at),
    })),
    total: 0,
  };
  response.total =
    response.escalations.length +
    response.failedJobs.length +
    response.unconfirmedMessages.length +
    response.failedEnrollments.length;
  return response;
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** Raw SQL returns JSON columns as text. */
function parseJson(value: Record<string, unknown> | string | null): Record<string, unknown> | null {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return null;
  }
}
