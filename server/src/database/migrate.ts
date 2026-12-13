import sequelize from '#database/index.ts';
import { migrator } from '#database/migrator.ts';

/**
 * npm run db:migrate   → run every migration that has not run yet
 * npm run db:rollback  → undo the last migration
 * npm run db:status    → list executed and pending migrations
 * npm run db:reset     → undo all, then run all (local development only)
 */
const command = process.argv[2] ?? 'up';

try {
  if (command === 'up') {
    const done = await migrator.up();
    console.log(
      done.length ? `✅ Ran ${done.length} migration(s): ${done.map(m => m.name).join(', ')}` : '✅ Nothing to migrate.'
    );
  } else if (command === 'down') {
    const undone = await migrator.down();
    console.log(undone.length ? `↩️  Rolled back: ${undone.map(m => m.name).join(', ')}` : 'Nothing to roll back.');
  } else if (command === 'status') {
    const executed = await migrator.executed();
    const pending = await migrator.pending();
    console.log(
      'Executed:',
      executed.map(m => m.name)
    );
    console.log(
      'Pending: ',
      pending.map(m => m.name)
    );
  } else if (command === 'reset') {
    await migrator.down({ to: 0 });
    const done = await migrator.up();
    console.log(`✅ Reset done. Ran ${done.length} migration(s).`);
  } else {
    console.error(`Unknown command "${command}". Use up, down, status or reset.`);
    process.exitCode = 1;
  }
} catch (error) {
  console.error('❌ Migration failed:', error);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
