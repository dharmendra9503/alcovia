import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { readdir } from 'fs/promises';

import type { Transaction } from 'sequelize';

import sequelize from '#database/index.ts';

/**
 * npm run db:seed
 * Runs every file in database/seeders in name order, each in its own transaction.
 * Seeders are idempotent (findOrCreate): running them twice creates nothing new.
 */
const seedersDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'seeders');

try {
  const files = (await readdir(seedersDir)).filter(file => file.endsWith('.ts')).sort();
  for (const file of files) {
    const mod = (await import(pathToFileURL(path.join(seedersDir, file)).href)) as {
      seed: (transaction: Transaction) => Promise<string>;
    };
    const summary = await sequelize.transaction(transaction => mod.seed(transaction));
    console.log(`🌱 ${file.padEnd(32)} ${summary}`);
  }
  console.log('✅ Seeding done.');
} catch (error) {
  console.error('❌ Seeding failed:', error);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
