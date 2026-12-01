import { describe, it, expect } from 'vitest'
import { parseServerEnv, parsePublicEnv, serverEnvSchema, EnvValidationError } from './env'

const validServer = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  APP_URL: 'https://example.com',
  PORT: 3000,
}

describe('serverEnvSchema', () => {
  it('parses valid production env', () => {
    const env = parseServerEnv(validServer)
    expect(env.NODE_ENV).toBe('production')
    expect(env.DATABASE_URL).toContain('postgresql://')
  })
  it('applies defaults', () => {
    const env = parseServerEnv({ DATABASE_URL: 'postgres://localhost/db' })
    expect(env.NODE_ENV).toBe('development')
    expect(env.APP_URL).toBe('http://localhost:3000')
    expect(env.PORT).toBe(3000)
  })
  it('throws when DATABASE_URL missing', () => {
    expect(() => parseServerEnv({ NODE_ENV: 'production' })).toThrow(EnvValidationError)
  })
  it('throws when DATABASE_URL is not postgres', () => {
    expect(() => parseServerEnv({ DATABASE_URL: 'mysql://localhost/db' })).toThrow(EnvValidationError)
  })
  it('throws on empty DATABASE_URL', () => {
    expect(() => parseServerEnv({ DATABASE_URL: '' })).toThrow(EnvValidationError)
  })
  it('throws on bad NODE_ENV', () => {
    expect(serverEnvSchema.safeParse({ ...validServer, NODE_ENV: 'staging' }).success).toBe(false)
  })
  it('coerces PORT string', () => {
    expect(parseServerEnv({ DATABASE_URL: 'postgres://x', PORT: '8080' }).PORT).toBe(8080)
  })
})

describe('publicEnvSchema', () => {
  it('applies defaults for empty public env', () => {
    const pub = parsePublicEnv({})
    expect(pub.PUBLIC_SITE_NAME).toBe('Properties Management')
    expect(pub.PUBLIC_APP_URL).toBe('http://localhost:3000')
  })
  it('rejects bad public email', () => {
    expect(() => parsePublicEnv({ PUBLIC_CONTACT_EMAIL: 'not-an-email' })).toThrow(EnvValidationError)
  })
  it('accepts empty public email', () => {
    expect(parsePublicEnv({ PUBLIC_CONTACT_EMAIL: '' }).PUBLIC_CONTACT_EMAIL).toBe('')
  })
})
