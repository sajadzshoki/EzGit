/**
 * Prisma CLI configuration (Prisma 7): connection URL for Migrate lives here,
 * not in schema.prisma. Runtime connections use the driver adapter in
 * src/db/prisma.database.ts. See docs/DATABASE.md §5.
 */
import 'dotenv/config';

import { defineConfig } from 'prisma/config';

const url =
  process.env['DATABASE_URL'] ??
  'postgresql://ezgit:ezgit-dev-only@localhost:5432/ezgit?schema=public';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url,
  },
});
