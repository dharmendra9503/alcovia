import type { Transaction } from 'sequelize';

import { StudySubject } from '#models/index.ts';

const subjects = ['Maths', 'Physics', 'Chemistry', 'Biology', 'English', 'Computer Science', 'Business Studies'];

export async function seed(transaction: Transaction): Promise<string> {
  let created = 0;
  for (const name of subjects) {
    const [, isNew] = await StudySubject.findOrCreate({ where: { name }, defaults: { name }, transaction });
    if (isNew) created += 1;
  }
  return `study_subjects: ${created} created`;
}
