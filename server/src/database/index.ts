import { Sequelize } from 'sequelize';

import { getDatabaseConfig } from '#config/db.config.ts';

/**
 * The one Sequelize instance for the whole server (API and worker).
 *
 * Transactions: always use a managed transaction and pass `{ transaction: t }`
 * to EVERY query inside it. A query without it runs outside the transaction
 * and breaks the "all or nothing" guarantee.
 *
 *   await sequelize.transaction(async t => {
 *     await Student.update({...}, { where: {...}, transaction: t });
 *     await ScheduledJob.create({...}, { transaction: t });
 *   });
 */
const sequelize = new Sequelize(getDatabaseConfig());

export default sequelize;
