import { createFileRoute } from '@tanstack/react-router'
import { getPrisma } from '@/core/db/prisma'

const READY_TIMEOUT_MS = 3_000

export const Route = createFileRoute('/api/ready')({
  server: {
    handlers: {
      GET: async () => {
        const startedAt = Date.now()
        try {
          await checkDatabase()
          return Response.json(
            {
              status: 'ready',
              db: 'ok',
              latencyMs: Date.now() - startedAt,
              timestamp: new Date().toISOString(),
            },
            {
              status: 200,
              headers: { 'Cache-Control': 'no-store' },
            },
          )
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Database readiness check failed'
          console.error('[ready] database check failed:', message)
          return Response.json(
            {
              status: 'unavailable',
              db: 'error',
              latencyMs: Date.now() - startedAt,
              timestamp: new Date().toISOString(),
            },
            {
              status: 503,
              headers: { 'Cache-Control': 'no-store' },
            },
          )
        }
      },
    },
  },
})

async function checkDatabase(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Database health check timed out')), READY_TIMEOUT_MS)
  })
  try {
    await Promise.race([getPrisma().$queryRaw`SELECT 1`, timeout])
  } finally {
    if (timer) clearTimeout(timer)
  }
}
