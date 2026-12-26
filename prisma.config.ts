import 'dotenv/config'
import { defineConfig } from 'prisma/config'

const datasourceUrl =
  process.env.DIRECT_URL?.trim() ||
  process.env.DATABASE_URL?.trim() ||
  'postgresql://placeholder:placeholder@localhost:5432/placeholder'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Prefer DIRECT_URL for Prisma CLI (migrations, introspection, studio) so Supabase
    // poolers (e.g. Supavisor transaction mode on port 6555/6543) are bypassed.
    // Placeholder fallback only lets `prisma generate` succeed during Docker builds without secrets.
    // Runtime queries validate DATABASE_URL in src/core/env.ts.
    url: datasourceUrl,
  },
})
