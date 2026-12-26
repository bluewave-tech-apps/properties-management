import { describe, it, expect } from 'vitest'
import { isAdminUser } from './supabase-server'

describe('isAdminUser', () => {
  it('returns true only when app_metadata.role is admin', () => {
    expect(isAdminUser({ app_metadata: { role: 'admin' } })).toBe(true)
  })
  it('returns false for missing user or non-admin role', () => {
    expect(isAdminUser(null)).toBe(false)
    expect(isAdminUser(undefined)).toBe(false)
    expect(isAdminUser({ app_metadata: {} })).toBe(false)
    expect(isAdminUser({ app_metadata: { role: 'user' } })).toBe(false)
    expect(isAdminUser({ app_metadata: { role: 'ADMIN' } })).toBe(false)
  })
})
