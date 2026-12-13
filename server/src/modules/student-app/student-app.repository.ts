import type { Transaction } from 'sequelize';

import { STAGES } from '@alcovia/shared/stages.ts';

import { Op } from 'sequelize';

import { Student } from '#models/index.ts';

/** Database access for the student app. */

export function findStudentById(studentId: number) {
  return Student.findByPk(studentId);
}

/** Records the first download tap only; later taps keep the first time. */
export async function markAppDownloaded(studentId: number, at: Date) {
  await Student.update({ app_downloaded_at: at }, { where: { id: studentId, app_downloaded_at: null } });
}

/** Students whose login number this is, newest first (a parent may give the same number for two children). */
export function findStudentsByPhone(phone: string) {
  return Student.findAll({
    where: { phone, current_stage: { [Op.ne]: STAGES.CLOSED } },
    order: [['id', 'DESC']],
  });
}

export async function recordLogin(
  studentId: number,
  values: { at: Date; isFirstLogin: boolean },
  transaction: Transaction
) {
  await Student.update(
    values.isFirstLogin ? { first_login_at: values.at, last_active_at: values.at } : { last_active_at: values.at },
    { where: { id: studentId }, transaction }
  );
}
