import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

import type { QueryInterface } from 'sequelize';
import { SequelizeStorage, Umzug } from 'umzug';

import sequelize from '#database/index.ts';

const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

type MigrationModule = {
  up: (queryInterface: QueryInterface) => Promise<void>;
  down: (queryInterface: QueryInterface) => Promise<void>;
};

/**
 * Umzug runs the files in database/migrations in name order and records each
 * one in the `sequelize_migrations` table, so it never runs twice.
 * We never use sequelize.sync(): the migrations are the only source of the schema.
 */
export const migrator = new Umzug({
  migrations: {
    glob: ['*.ts', { cwd: migrationsDir }],
    resolve: ({ name, path: migrationPath }) => {
      if (!migrationPath) throw new Error(`Migration file path is missing for ${name}`);
      const load = async () => (await import(pathToFileURL(migrationPath).href)) as MigrationModule;
      return {
        name,
        up: async () => (await load()).up(sequelize.getQueryInterface()),
        down: async () => (await load()).down(sequelize.getQueryInterface()),
      };
    },
  },
  storage: new SequelizeStorage({ sequelize, tableName: 'sequelize_migrations' }),
  logger: undefined,
});
