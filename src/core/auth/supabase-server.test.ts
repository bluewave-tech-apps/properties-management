import { describe, it, expect } from 'vitest'
import { requireCompanyContext, toAuthUserDTO } from './supabase-server'
import type { AuthorizationSnapshot } from '@/modules/rbac/infrastructure/prisma-authorization-service'

const makeSnap = (overrides: Partial<AuthorizationSnapshot> = {}): AuthorizationSnapshot => ({
  userProfileId: '11111111-1111-1111-1111-111111111111',
  authUserId: '22222222-2222-2222-2222-222222222222',
  email: 'admin@example.com',
  displayName: 'Admin',
  preferredLocale: 'EN',
  accountStatus: 'ACTIVE',
  isPlatformAdmin: true,
  isPlatformSuperAdmin: true,
  actorMinHierarchyRank: 0,
  activeCompanyId: '33333333-3333-3333-3333-333333333333',
  linkedEmployeeId: null,
  linkedOwnerIds: [],
  accessibleCompanies: [],
  permissions: new Set(['organization.company.view', 'rbac.role.view']),
  permissionSources: [],
  scopes: [],
  roleCodes: ['platform_super_admin'],
  ...overrides,
})

describe('supabase-server DB RBAC helpers', () => {
  it('maps AuthorizationSnapshot to AuthUserDTO without leaking internals', () => {
    const dto = toAuthUserDTO(makeSnap())
    expect(dto.email).toBe('admin@example.com')
    expect(dto.isPlatformAdmin).toBe(true)
    expect(dto.permissions).toEqual(['organization.company.view', 'rbac.role.view'])
    expect(dto.activeCompanyId).toBe('33333333-3333-3333-3333-333333333333')
  })

  it('requireCompanyContext returns activeCompanyId or throws SCOPE_OUTSIDE_COMPANY', () => {
    expect(requireCompanyContext(makeSnap())).toBe('33333333-3333-3333-3333-333333333333')
    expect(() => requireCompanyContext(makeSnap({ activeCompanyId: null }))).toThrow()
  })
})
