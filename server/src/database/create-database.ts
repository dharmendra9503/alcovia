import mysql from 'mysql2/promise';

import { config } from '#config/env.config.ts';

/**
 * Creates the database named in DB_NAME if it does not exist yet.
 * Run once on a new machine: npm run db:create
 */
const name = config.get('DB_NAME');
if (!/^[a-zA-Z0-9_]+$/.test(name)) {
  console.error(`❌ DB_NAME "${name}" may only contain letters, numbers and underscores.`);
  process.exit(1);
}

const connection = await mysql.createConnection({
  host: config.get('DB_HOST'),
  port: config.get('DB_PORT'),
  user: config.get('DB_USER'),
  password: config.get('DB_PASSWORD'),
});

await connection.query(`CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
await connection.end();
console.log(`✅ Database "${name}" is ready.`);
