import 'dotenv/config'
import { Pool } from 'pg'
import { PrismaClient } from '@/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { getServerEnv } from '../env'

const globalForPrisma = globalThis as unknown as {
  __prisma?: PrismaClient
  __pgPool?: Pool
  __prismaShutdownHooked?: boolean
}

/**
 * Returns a process-wide PrismaClient singleton backed by a bounded pg.Pool.
 * Cached in ALL environments (including production) to prevent pool exhaustion
 * across horizontally scaled replicas.
 */
export function getPrisma(): PrismaClient {
  if (globalForPrisma.__prisma) return globalForPrisma.__prisma

  const env = getServerEnv()
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: env.DB_POOL_MAX,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  })
  const adapter = new PrismaPg(pool, {
    disposeExternalPool: false,
    onPoolError: (err) => {
      console.error('[prisma:pool] unexpected idle client error:', err.message)
    },
  })
  const client = new PrismaClient({ adapter })

  globalForPrisma.__pgPool = pool
  globalForPrisma.__prisma = client

  if (!globalForPrisma.__prismaShutdownHooked) {
    globalForPrisma.__prismaShutdownHooked = true
    const shutdown = () => {
      void disconnectPrisma()
    }
    process.once('SIGTERM', shutdown)
    process.once('SIGINT', shutdown)
  }

  return client
}

export async function disconnectPrisma(): Promise<void> {
  const client = globalForPrisma.__prisma
  const pool = globalForPrisma.__pgPool
  globalForPrisma.__prisma = undefined
  globalForPrisma.__pgPool = undefined

  try {
    await client?.$disconnect()
  } finally {
    await pool?.end()
  }
}
