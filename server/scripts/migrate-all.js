/**
 * Runs every service's migrations in foreign-key dependency order.
 *
 *   node scripts/migrate-all.js up           # apply pending migrations
 *   node scripts/migrate-all.js up --fake    # baseline: mark all as run without executing
 *
 * Each service records its migrations in its own table (pgmigrations_<service>).
 * Use --fake once on a database that was created by the old monolith: it marks
 * only the monolith's migrations (001-015) as run; run `up` afterwards to apply
 * anything newer.
 */
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Order matters: later services reference tables owned by earlier ones.
const ORDER = ['identity', 'academic', 'registration', 'grading', 'withdrawal', 'complaint', 'notification', 'audit'];

const [direction = 'up', ...extra] = process.argv.slice(2);
if (direction !== 'up') {
  console.error('Only "up" is supported here. Roll back one service with: npm run migrate:down -w @ugs/<name>-service');
  process.exit(1);
}

// Highest migration number that existed in the monolith
const MONOLITH_LAST_MIGRATION = 15;
const fake = extra.includes('--fake');

const bin = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'node-pg-migrate.cmd' : 'node-pg-migrate');

for (const name of ORDER) {
  console.log(`\n=== ${name}-service ===`);
  const cwd = path.join(root, 'services', `${name}-service`);
  const args = ['up'];
  if (fake) {
    // Baseline only the migrations the monolith already applied
    const count = fs.readdirSync(path.join(cwd, 'migrations'))
      .filter((f) => f.endsWith('.sql') && parseInt(f, 10) <= MONOLITH_LAST_MIGRATION).length;
    if (count === 0) continue;
    args.push(String(count));
  }
  const result = spawnSync(
    bin,
    [...args, '-m', 'migrations', '-t', `pgmigrations_${name}`, '--envPath', path.join(root, '.env'), '--advisory-lock-mode', 'wait', ...extra],
    { cwd, stdio: 'inherit', env: process.env }
  );
  if (result.status !== 0) {
    console.error(`\nMigrations failed in ${name}-service; stopping.`);
    process.exit(result.status || 1);
  }
}
console.log('\nAll service migrations are up to date.');
