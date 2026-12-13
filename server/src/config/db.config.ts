import type { Options } from 'sequelize';

import { config } from '#config/env.config.ts';

/**
 * Sequelize options.
 *
 * IMPORTANT: timezone is UTC ('+00:00'), not IST. Every datetime is stored in
 * UTC and converted to IST only to check quiet hours or to show it on screen
 * (see AGENTS.md, rule 3). Do not change this to '+05:30'.
 */
export const getDatabaseConfig = (): Options => ({
  host: config.get('DB_HOST'),
  port: config.get('DB_PORT'),
  username: config.get('DB_USER'),
  password: config.get('DB_PASSWORD'),
  database: config.get('DB_NAME'),
  dialect: 'mysql',
  timezone: '+00:00',
  dialectOptions: {
    // mysql2 reads DATETIME values as UTC too.
    timezone: 'Z',
    dateStrings: false,
  },

  define: {
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    freezeTableName: true,
  },

  pool: {
    max: config.get('DB_POOL_MAX'),
    min: config.get('DB_POOL_MIN'),
    acquire: config.get('DB_POOL_ACQUIRE'),
    idle: config.get('DB_POOL_IDLE'),
    evict: config.get('DB_POOL_EVICT'),
  },

  retry: {
    max: 3,
    match: [
      /SequelizeConnectionError/,
      /SequelizeConnectionRefusedError/,
      /SequelizeHostNotFoundError/,
      /SequelizeHostNotReachableError/,
      /SequelizeInvalidConnectionError/,
      /SequelizeConnectionTimedOutError/,
      /ETIMEDOUT/,
      /ECONNRESET/,
      /ECONNREFUSED/,
    ],
  },

  logging: false,
});
