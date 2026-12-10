/**
 * Applies database migrations on deploy.
 *
 * Databases created before migrations were introduced (schema applied with
 * `prisma db push`) have tables but no migration history. For those, the schema
 * is synced once without allowing data loss and the existing migrations are
 * recorded as applied. After that every deploy runs `prisma migrate deploy`.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

const apiDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const schema = join(apiDir, 'prisma', 'schema.prisma');
const migrationsDir = join(apiDir, 'prisma', 'migrations');

function prisma(...args) {
  execFileSync('npx', ['prisma', ...args, '--schema', schema], { stdio: 'inherit', cwd: apiDir });
}

async function tableExists(client, name) {
  const rows = await client.$queryRaw`
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = current_schema() AND table_name = ${name}`;
  return rows.length > 0;
}

const client = new PrismaClient();
try {
  const hasHistory = await tableExists(client, '_prisma_migrations');
  const hasTables = await tableExists(client, 'User');

  if (!hasHistory && hasTables) {
    console.log('Existing database without migration history: syncing schema and recording baseline');
    // No --accept-data-loss: a destructive change stops the deploy instead of dropping data.
    prisma('db', 'push', '--skip-generate');
    const migrations = readdirSync(migrationsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    for (const migration of migrations) {
      prisma('migrate', 'resolve', '--applied', migration);
    }
  }
} finally {
  await client.$disconnect();
}

prisma('migrate', 'deploy');
