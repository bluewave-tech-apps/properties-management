import { describe, it, expect } from 'vitest'
import {
  parseServerEnv,
  parseAuthEnv,
  parsePublicEnv,
  serverEnvSchema,
  EnvValidationError,
} from './env'

const validServer = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  DB_POOL_MAX: 8,
  APP_URL: 'https://example.com',
  PORT: 3014,
}

describe('serverEnvSchema', () => {
  it('parses valid production env', () => {
    const env = parseServerEnv(validServer)
    expect(env.NODE_ENV).toBe('production')
    expect(env.DATABASE_URL).toContain('postgresql://')
    expect(env.DB_POOL_MAX).toBe(8)
  })
  it('applies defaults', () => {
    const env = parseServerEnv({ DATABASE_URL: 'postgres://localhost/db' })
    expect(env.NODE_ENV).toBe('development')
    expect(env.APP_URL).toBe('http://localhost:3014')
    expect(env.PORT).toBe(3014)
    expect(env.DB_POOL_MAX).toBe(8)
  })
  it('throws when DATABASE_URL missing', () => {
    expect(() => parseServerEnv({ NODE_ENV: 'production' })).toThrow(EnvValidationError)
  })
  it('throws when DATABASE_URL is not postgres', () => {
    expect(() => parseServerEnv({ DATABASE_URL: 'mysql://localhost/db' })).toThrow(
      EnvValidationError,
    )
  })
  it('throws on empty DATABASE_URL', () => {
    expect(() => parseServerEnv({ DATABASE_URL: '' })).toThrow(EnvValidationError)
  })
  it('throws on bad NODE_ENV', () => {
    expect(serverEnvSchema.safeParse({ ...validServer, NODE_ENV: 'staging' }).success).toBe(false)
  })
  it('rejects out-of-range DB_POOL_MAX', () => {
    expect(serverEnvSchema.safeParse({ ...validServer, DB_POOL_MAX: 0 }).success).toBe(false)
    expect(serverEnvSchema.safeParse({ ...validServer, DB_POOL_MAX: 100 }).success).toBe(false)
  })
  it('coerces PORT and DB_POOL_MAX strings', () => {
    const env = parseServerEnv({ DATABASE_URL: 'postgres://x', PORT: '8080', DB_POOL_MAX: '10' })
    expect(env.PORT).toBe(8080)
    expect(env.DB_POOL_MAX).toBe(10)
  })
})

describe('authEnvSchema', () => {
  it('parses valid Supabase auth env', () => {
    const auth = parseAuthEnv({
      SUPABASE_URL: 'http://kong:8000',
      SUPABASE_ANON_KEY: 'anon-key',
    })
    expect(auth.SUPABASE_URL).toBe('http://kong:8000')
    expect(auth.SUPABASE_ANON_KEY).toBe('anon-key')
  })
  it('throws on missing SUPABASE_URL or SUPABASE_ANON_KEY', () => {
    expect(() => parseAuthEnv({ SUPABASE_URL: 'http://kong:8000' })).toThrow(EnvValidationError)
    expect(() => parseAuthEnv({ SUPABASE_ANON_KEY: 'anon' })).toThrow(EnvValidationError)
  })
})

describe('publicEnvSchema', () => {
  it('applies defaults for empty public env', () => {
    const pub = parsePublicEnv({})
    expect(pub.PUBLIC_SITE_NAME).toBe('Properties Management')
    expect(pub.PUBLIC_APP_URL).toBe('http://localhost:3014')
  })
  it('rejects bad public email', () => {
    expect(() => parsePublicEnv({ PUBLIC_CONTACT_EMAIL: 'not-an-email' })).toThrow(
      EnvValidationError,
    )
  })
  it('accepts empty public email', () => {
    expect(parsePublicEnv({ PUBLIC_CONTACT_EMAIL: '' }).PUBLIC_CONTACT_EMAIL).toBe('')
  })
})
