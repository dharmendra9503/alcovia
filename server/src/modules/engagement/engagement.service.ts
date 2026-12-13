import type { SaveStudyLogRequest, StudentEngagement, StudyLogDay, StudyLogState } from '@alcovia/shared/api-types.ts';
import { missedDaysInARow, shiftIsoDate } from '@alcovia/shared/engagement-rules.ts';
import { STAGES } from '@alcovia/shared/stages.ts';

import { clock } from '#core/clock.ts';
import { badRequest, conflict, notFound } from '#core/errors.ts';
import sequelize from '#database/index.ts';
import type { StudentModel } from '#models/Student.ts';
import { touchLastActive } from '#modules/onboarding-questions/onboarding-questions.repository.ts';
import { lockStudent } from '#modules/students/students.repository.ts';

import {
  findLastLogDate,
  findStudyLog,
  listActiveSubjects,
  listStudyDays,
  saveStudyLog,
} from './engagement.repository.ts';
import { istDate } from './ist-dates.ts';

/** Days from `fromDate` to `today`, with 0 minutes for days without a log. */
async function studyDays(studentId: number, today: string, days: number): Promise<StudyLogDay[]> {
  const fromDate = shiftIsoDate(today, -(days - 1));
  const rows = new Map((await listStudyDays(studentId, fromDate)).map(row => [String(row.log_date), row]));
  return Array.from({ length: days }, (_, index) => {
    const date = shiftIsoDate(fromDate, index);
    const row = rows.get(date);
    return { date, minutes: Number(row?.minutes ?? 0), subjects: row?.subjects ? row.subjects.split('|') : [] };
  });
}

/** GET for the app: subjects, today's log (to edit) and the last 7 days. */
export async function getStudyLogState(studentId: number): Promise<StudyLogState> {
  const today = istDate(clock.now());
  const [subjects, log] = await Promise.all([listActiveSubjects(), findStudyLog(studentId, today)]);
  const loaded = log as
    | (typeof log & {
        entries: Array<{ study_subject_id: number; topic: string; minutes_spent: number; subject: { name: string } }>;
      })
    | null;
  return {
    today,
    subjects: subjects.map(subject => ({ id: subject.id, name: subject.name })),
    todayLog: loaded
      ? {
          entries: loaded.entries.map(entry => ({
            subjectId: entry.study_subject_id,
            subjectName: entry.subject.name,
            topic: entry.topic,
            minutes: entry.minutes_spent,
          })),
          reflection: loaded.reflection_note,
        }
      : null,
    recentDays: await studyDays(studentId, today, 7),
  };
}

/**
 * Save today's study (what the Alcovia app sends). Only for ACTIVE students
 * (onboarding finished). Today = the IST date of clock.now(), so fast-forward
 * moves it too. Also counts as app activity (last_active_at).
 */
export async function saveTodayStudyLog(studentId: number, input: SaveStudyLogRequest): Promise<StudyLogState> {
  const subjects = new Set((await listActiveSubjects()).map(subject => subject.id));
  if (input.entries.length === 0) throw badRequest('Add at least one subject');
  if (new Set(input.entries.map(entry => entry.subjectId)).size !== input.entries.length) {
    throw badRequest('Each subject only once per day');
  }
  for (const entry of input.entries) {
    if (!subjects.has(entry.subjectId)) throw badRequest('Unknown subject');
  }

  await sequelize.transaction(async t => {
    const student = await lockStudent(studentId, t);
    if (!student) throw notFound('Account not found');
    if (student.current_stage !== STAGES.ACTIVE) throw conflict('Study logs open after onboarding is finished.');
    const now = clock.now();
    await saveStudyLog(
      {
        studentId,
        logDate: istDate(now),
        reflection: input.reflection?.trim() || null,
        entries: input.entries.map(entry => ({
          subjectId: entry.subjectId,
          topic: entry.topic.trim(),
          minutes: entry.minutes,
        })),
      },
      t
    );
    await touchLastActive(studentId, now, t);
  });
  return getStudyLogState(studentId);
}

/** For the student page: streak and the last 14 days (ACTIVE students only). */
export async function getStudentEngagement(student: StudentModel): Promise<StudentEngagement | null> {
  if (student.current_stage !== STAGES.ACTIVE) return null;
  const today = istDate(clock.now());
  const recentDays = await studyDays(student.id, today, 14);
  const activeSince = istDate(student.onboarding_completed_at ?? student.current_stage_entered_at);
  return {
    missedDaysInARow: missedDaysInARow({
      loggedDates: recentDays.filter(day => day.minutes > 0).map(day => day.date),
      today,
      activeSince,
    }),
    lastLogDate: await findLastLogDate(student.id),
    recentDays,
  };
}
