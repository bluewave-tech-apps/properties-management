import { z } from 'zod'

/**
 * Environment validation — fail fast. Server secrets never reach the client.
 * Public vars must be prefixed `PUBLIC_` (see vite `envPrefix`).
 */

export const nodeEnvSchema = z.enum(['development', 'test', 'production']).default('development')

export const serverEnvSchema = z.object({
  NODE_ENV: nodeEnvSchema,
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .refine((v) => v.startsWith('postgres://') || v.startsWith('postgresql://'), {
      message: 'DATABASE_URL must be a PostgreSQL connection string',
    }),
  APP_URL: z.string().url().default('http://localhost:3000'),
  PORT: z.coerce.number().int().positive().default(3000),
})

export const publicEnvSchema = z.object({
  PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),
  PUBLIC_SITE_NAME: z.string().min(1).default('Properties Management'),
  PUBLIC_CONTACT_EMAIL: z.string().email().optional().or(z.literal('')),
  PUBLIC_CONTACT_PHONE: z.string().optional(),
})

export type ServerEnv = z.infer<typeof serverEnvSchema>
export type PublicEnv = z.infer<typeof publicEnvSchema>

export class EnvValidationError extends Error {
  readonly issues: z.ZodIssue[]
  constructor(issues: z.ZodIssue[]) {
    super(`Invalid environment variables:\n${issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n')}`)
    this.name = 'EnvValidationError'
    this.issues = issues
  }
}

export function parseServerEnv(input: Record<string, unknown>): ServerEnv {
  const result = serverEnvSchema.safeParse(input)
  if (!result.success) throw new EnvValidationError(result.error.issues)
  return result.data
}

export function parsePublicEnv(input: Record<string, unknown>): PublicEnv {
  const result = publicEnvSchema.safeParse(input)
  if (!result.success) throw new EnvValidationError(result.error.issues)
  return result.data
}

/** Public env is safe on client + server. */
export const publicEnv: PublicEnv = parsePublicEnv({
  PUBLIC_APP_URL: readVar('PUBLIC_APP_URL'),
  PUBLIC_SITE_NAME: readVar('PUBLIC_SITE_NAME'),
  PUBLIC_CONTACT_EMAIL: readVar('PUBLIC_CONTACT_EMAIL'),
  PUBLIC_CONTACT_PHONE: readVar('PUBLIC_CONTACT_PHONE'),
})

/** Server-only env. Call from server functions / server-only modules. Never import in client bundles. */
export function getServerEnv(): ServerEnv {
  return parseServerEnv({
    NODE_ENV: readVar('NODE_ENV'),
    DATABASE_URL: readVar('DATABASE_URL'),
    APP_URL: readVar('APP_URL'),
    PORT: readVar('PORT'),
  })
}

function readVar(key: string): string | undefined {
  // `import.meta.env` (Vite) + `process.env` (Node) coverage; public vars come through Vite.
  const fromImportMeta = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.[key]
  if (fromImportMeta != null) return fromImportMeta
  return process.env[key]
}
