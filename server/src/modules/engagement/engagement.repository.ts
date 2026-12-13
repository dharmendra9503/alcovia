import { Op, QueryTypes, type Transaction } from 'sequelize';

import { STAGES } from '@alcovia/shared/stages.ts';

import sequelize from '#database/index.ts';
import { StudyLog, StudyLogEntry, StudySubject } from '#models/index.ts';

/** Database access for study logs and the daily engagement check. */

export function listActiveSubjects() {
  return StudySubject.findAll({ where: { is_active: true }, order: [['name', 'ASC']] });
}

export function findStudyLog(studentId: number, logDate: string, transaction?: Transaction) {
  return StudyLog.findOne({
    where: { student_id: studentId, log_date: logDate },
    include: [{ model: StudyLogEntry, as: 'entries', include: [{ model: StudySubject, as: 'subject' }] }],
    transaction,
  });
}

/**
 * One log per student per IST day (UNIQUE student_id + log_date). Saving
 * again the same day replaces that day's entries — the app's "edit today".
 */
export async function saveStudyLog(
  values: {
    studentId: number;
    logDate: string;
    reflection: string | null;
    entries: Array<{ subjectId: number; topic: string; minutes: number }>;
  },
  transaction: Transaction
) {
  const [log] = await StudyLog.findOrCreate({
    where: { student_id: values.studentId, log_date: values.logDate },
    defaults: { student_id: values.studentId, log_date: values.logDate, reflection_note: values.reflection },
    transaction,
  });
  await log.update({ reflection_note: values.reflection }, { transaction });
  await StudyLogEntry.destroy({ where: { study_log_id: log.id }, transaction });
  await StudyLogEntry.bulkCreate(
    values.entries.map(entry => ({
      study_log_id: log.id,
      study_subject_id: entry.subjectId,
      topic: entry.topic,
      minutes_spent: entry.minutes,
    })),
    { transaction }
  );
}

/** Per day since `fromDate`: total minutes and subject names (computed, not stored — A48). */
export function listStudyDays(studentId: number, fromDate: string) {
  return sequelize.query<{ log_date: string; minutes: number; subjects: string | null }>(
    `SELECT log.log_date, COALESCE(SUM(entry.minutes_spent), 0) AS minutes,
            GROUP_CONCAT(DISTINCT subject.name ORDER BY subject.name SEPARATOR '|') AS subjects
       FROM study_logs AS log
       LEFT JOIN study_log_entries AS entry ON entry.study_log_id = log.id
       LEFT JOIN study_subjects AS subject ON subject.id = entry.study_subject_id
      WHERE log.student_id = :studentId AND log.log_date >= :fromDate
      GROUP BY log.log_date
      ORDER BY log.log_date`,
    { replacements: { studentId, fromDate }, type: QueryTypes.SELECT }
  );
}

export async function findLastLogDate(studentId: number): Promise<string | null> {
  const log = await StudyLog.findOne({ where: { student_id: studentId }, order: [['log_date', 'DESC']] });
  return log?.log_date ?? null;
}

/** Active, not paused students, with what the daily check needs. */
export function listStudentsForDailyCheck() {
  return sequelize.query<{
    id: number;
    onboarding_completed_at: Date | null;
    current_stage_entered_at: Date;
    last_active_at: Date | null;
  }>(
    `SELECT id, onboarding_completed_at, current_stage_entered_at, last_active_at
       FROM students
      WHERE current_stage = :active AND is_automation_paused = 0
      ORDER BY id`,
    { replacements: { active: STAGES.ACTIVE }, type: QueryTypes.SELECT }
  );
}

/** Logged dates since `fromDate` for many students at once (one query for the whole check). */
export async function listLoggedDates(studentIds: number[], fromDate: string): Promise<Map<number, string[]>> {
  const byStudent = new Map<number, string[]>();
  if (studentIds.length === 0) return byStudent;
  const logs = await StudyLog.findAll({
    where: { student_id: studentIds, log_date: { [Op.gte]: fromDate } },
    attributes: ['student_id', 'log_date'],
  });
  for (const log of logs) byStudent.set(log.student_id, [...(byStudent.get(log.student_id) ?? []), log.log_date]);
  return byStudent;
}
