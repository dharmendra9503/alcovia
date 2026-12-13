import { Op, type Transaction } from 'sequelize';

import { Parent, ParentFormLink, ParentFormSubmission, Student } from '#models/index.ts';

/** Database access for parent form links. */
export function insertFormLink(
  values: { studentId: number; tokenHash: string; expiresAt: Date },
  transaction: Transaction
) {
  return ParentFormLink.create(
    { student_id: values.studentId, token_hash: values.tokenHash, expires_at: values.expiresAt },
    { transaction }
  );
}

export async function setFormLinkTokenHash(linkId: number, tokenHash: string, transaction: Transaction) {
  await ParentFormLink.update({ token_hash: tokenHash }, { where: { id: linkId }, transaction });
}

/** The newest link that is not used, not revoked and not expired at `now`. */
export function findActiveFormLink(studentId: number, now: Date, transaction?: Transaction) {
  return ParentFormLink.findOne({
    where: { student_id: studentId, used_at: null, revoked_at: null, expires_at: { [Op.gt]: now } },
    order: [['id', 'DESC']],
    transaction,
  });
}

export function findLatestFormLink(studentId: number) {
  return ParentFormLink.findOne({ where: { student_id: studentId }, order: [['id', 'DESC']] });
}

export function findFormLinkByTokenHash(tokenHash: string, transaction?: Transaction) {
  return ParentFormLink.findOne({
    where: { token_hash: tokenHash },
    include: [{ model: Student, as: 'student', include: [{ model: Parent, as: 'parent' }] }],
    transaction,
  });
}

/** Locks the link while it is being used, so two submits cannot both pass the checks. */
export function lockFormLink(linkId: number, transaction: Transaction) {
  return ParentFormLink.findByPk(linkId, { lock: transaction.LOCK.UPDATE, transaction });
}

export async function markFormLinkUsed(linkId: number, usedAt: Date, transaction: Transaction) {
  await ParentFormLink.update({ used_at: usedAt }, { where: { id: linkId }, transaction });
}

export async function insertFormSubmission(
  values: { studentId: number; linkId: number; answers: Record<string, unknown> },
  transaction: Transaction
) {
  await ParentFormSubmission.create(
    { student_id: values.studentId, parent_form_link_id: values.linkId, form_answers: values.answers },
    { transaction }
  );
}

/** A17: the student's phone (and corrected name) are copied onto the student — messages read them from there. */
export async function updateStudentFromForm(
  studentId: number,
  values: { name: string; phone: string },
  transaction: Transaction
) {
  await Student.update({ name: values.name, phone: values.phone }, { where: { id: studentId }, transaction });
}

export function findFormSubmission(studentId: number) {
  return ParentFormSubmission.findOne({ where: { student_id: studentId } });
}
