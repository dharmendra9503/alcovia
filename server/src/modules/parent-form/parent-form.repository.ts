import { Op, type Transaction } from 'sequelize';

import { ParentFormLink } from '#models/index.ts';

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
