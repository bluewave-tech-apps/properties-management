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
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(8),
  APP_URL: z.string().url().default('http://localhost:3014'),
  PORT: z.coerce.number().int().positive().default(3014),
})

export const authEnvSchema = z.object({
  SUPABASE_URL: z.string().url('SUPABASE_URL must be a valid URL'),
  SUPABASE_ANON_KEY: z.string().min(1, 'SUPABASE_ANON_KEY is required'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
})

export const ownersCryptoEnvSchema = z.object({
  OWNER_PII_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'OWNER_PII_ENCRYPTION_KEY must be a 64-character hex string (32 bytes)'),
  OWNER_PII_BLIND_INDEX_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'OWNER_PII_BLIND_INDEX_KEY must be a 64-character hex string (32 bytes)')
    .optional(),
})

export const publicEnvSchema = z.object({
  PUBLIC_APP_URL: z.string().url().default('http://localhost:3014'),
  PUBLIC_SITE_NAME: z.string().min(1).default('Properties Management'),
  PUBLIC_CONTACT_EMAIL: z.string().email().optional().or(z.literal('')),
  PUBLIC_CONTACT_PHONE: z.string().optional(),
})

export type ServerEnv = z.infer<typeof serverEnvSchema>
export type AuthEnv = z.infer<typeof authEnvSchema>
export type OwnersCryptoEnv = z.infer<typeof ownersCryptoEnvSchema>
export type PublicEnv = z.infer<typeof publicEnvSchema>

export class EnvValidationError extends Error {
  readonly issues: z.ZodIssue[]
  constructor(issues: z.ZodIssue[]) {
    super(
      `Invalid environment variables:\n${issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n')}`,
    )
    this.name = 'EnvValidationError'
    this.issues = issues
  }
}

export function parseServerEnv(input: Record<string, unknown>): ServerEnv {
  const result = serverEnvSchema.safeParse(input)
  if (!result.success) throw new EnvValidationError(result.error.issues)
  return result.data
}

export function parseAuthEnv(input: Record<string, unknown>): AuthEnv {
  const result = authEnvSchema.safeParse(input)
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
    DB_POOL_MAX: readVar('DB_POOL_MAX'),
    APP_URL: readVar('APP_URL'),
    PORT: readVar('PORT'),
  })
}

/** Server-only Supabase Auth env. Validated lazily so public pages/tests without auth still boot. */
export function getAuthEnv(): AuthEnv {
  return parseAuthEnv({
    SUPABASE_URL: readVar('SUPABASE_URL'),
    SUPABASE_ANON_KEY: readVar('SUPABASE_ANON_KEY'),
    SUPABASE_SERVICE_ROLE_KEY: readVar('SUPABASE_SERVICE_ROLE_KEY'),
  })
}

/** Server-only AES-256-GCM encryption env for Owner PII & Bank Account fields. */
export function getOwnersCryptoEnv(): OwnersCryptoEnv {
  const result = ownersCryptoEnvSchema.safeParse({
    OWNER_PII_ENCRYPTION_KEY: readVar('OWNER_PII_ENCRYPTION_KEY'),
    OWNER_PII_BLIND_INDEX_KEY: readVar('OWNER_PII_BLIND_INDEX_KEY'),
  })
  if (!result.success) throw new EnvValidationError(result.error.issues)
  return result.data
}

function readVar(key: string): string | undefined {
  // `import.meta.env` (Vite) + `process.env` (Node) coverage; public vars come through Vite.
  const fromImportMeta = (import.meta as unknown as { env?: Record<string, string | undefined> })
    .env?.[key]
  if (fromImportMeta != null) return fromImportMeta
  return process.env[key]
}
