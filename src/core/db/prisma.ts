import { PrismaClient } from '@/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { getServerEnv } from '../env'

const globalForPrisma = globalThis as unknown as { __prisma?: PrismaClient }

export function getPrisma(): PrismaClient {
  if (globalForPrisma.__prisma) return globalForPrisma.__prisma
  const connectionString = getServerEnv().DATABASE_URL
  const adapter = new PrismaPg({ connectionString })
  const client = new PrismaClient({ adapter })
  if (process.env.NODE_ENV !== 'production') globalForPrisma.__prisma = client
  return client
}

/** Convenience singleton. Server-only. */
export const prisma: PrismaClient = getPrisma()
