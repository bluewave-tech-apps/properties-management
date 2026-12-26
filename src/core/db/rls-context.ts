import type { PrismaClient } from '@/generated/prisma/client'
import { getPrisma } from './prisma'

export type PrismaTx = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>

export interface RlsSessionContext {
  readonly userProfileId: string | null
  readonly companyId: string | null
  readonly isPlatformAdmin: boolean
}

/**
 * Executes a callback inside a PostgreSQL transaction under the restricted
 * non-BYPASSRLS `app_user` role with transaction-local session claims.
 *
 * Uses `SET LOCAL ROLE app_user` + `set_config(..., true)` so claims never
 * leak across pooled connections after commit/rollback.
 */
export async function withRlsContext<T>(
  ctx: RlsSessionContext,
  fn: (tx: PrismaTx) => Promise<T>,
  prisma: PrismaClient = getPrisma(),
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe('SET LOCAL ROLE app_user')
      await tx.$executeRaw`SELECT set_config('app.user_id', ${ctx.userProfileId ?? ''}, true)`
      await tx.$executeRaw`SELECT set_config('app.company_id', ${ctx.companyId ?? ''}, true)`
      await tx.$executeRaw`SELECT set_config('app.is_platform_admin', ${ctx.isPlatformAdmin ? 'true' : 'false'}, true)`
      return fn(tx)
    },
    { maxWait: 5_000, timeout: 15_000 },
  )
}

/**
 * Executes a read-only public query under PostgreSQL's `anon` role so public
 * listing routes strictly obey `anon` RLS policies (published + approved only).
 */
export async function withPublicRlsContext<T>(
  fn: (tx: PrismaTx) => Promise<T>,
  prisma: PrismaClient = getPrisma(),
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe('SET LOCAL ROLE anon')
      await tx.$executeRaw`SELECT set_config('app.user_id', '', true)`
      await tx.$executeRaw`SELECT set_config('app.company_id', '', true)`
      await tx.$executeRaw`SELECT set_config('app.is_platform_admin', 'false', true)`
      return fn(tx)
    },
    { maxWait: 5_000, timeout: 15_000 },
  )
}
