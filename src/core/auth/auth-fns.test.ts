import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { AuthorizationSnapshot } from '@/modules/rbac/infrastructure/prisma-authorization-service'

const mockSignInWithPassword = vi.fn()
const mockSignOut = vi.fn()
const mockFindUnique = vi.fn()
const mockUpdate = vi.fn()
const mockGetAuthContextForUser = vi.fn()
const mockGetSessionAuthContext = vi.fn()
const mockRequireAuthenticatedContext = vi.fn()
const mockSetActiveCompanyCookie = vi.fn()
const mockInvalidateUserAuthzCache = vi.fn()
const mockGetLocaleFromCookie = vi.fn()
const mockSetLocaleCookie = vi.fn()

vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    const builder = {
      validator: () => builder,
      handler: <T,>(fn: T) => fn,
    }
    return builder
  },
}))

vi.mock('./supabase-server', () => ({
  createSupabaseServerClient: () => ({
    auth: {
      signInWithPassword: mockSignInWithPassword,
      signOut: mockSignOut,
    },
  }),
  getAuthContextForUser: mockGetAuthContextForUser,
  getSessionAuthContext: mockGetSessionAuthContext,
  requireAuthenticatedContext: mockRequireAuthenticatedContext,
  setActiveCompanyCookie: mockSetActiveCompanyCookie,
  toAuthUserDTO: (snap: AuthorizationSnapshot) => ({
    id: snap.authUserId,
    userProfileId: snap.userProfileId,
    email: snap.email,
    displayName: snap.displayName,
    preferredLocale: snap.preferredLocale,
    role: snap.roleCodes[0] ?? 'user',
    isPlatformAdmin: snap.isPlatformAdmin,
    isPlatformSuperAdmin: snap.isPlatformSuperAdmin,
    activeCompanyId: snap.activeCompanyId,
    accessibleCompanies: snap.accessibleCompanies,
    permissions: [...snap.permissions].sort(),
    roleCodes: snap.roleCodes,
  }),
}))

vi.mock('@/core/db/prisma', () => ({
  getPrisma: () => ({
    userProfile: {
      findUnique: mockFindUnique,
      update: mockUpdate,
    },
  }),
}))

vi.mock('@/modules/rbac/infrastructure/prisma-authorization-service', () => ({
  invalidateUserAuthzCache: mockInvalidateUserAuthzCache,
}))

vi.mock('@/core/i18n/locale-cookie.server', () => ({
  getLocaleFromCookie: mockGetLocaleFromCookie,
  setLocaleCookie: mockSetLocaleCookie,
}))

const { signInFn, switchActiveCompanyFn } = await import('./auth-fns')

const makeSnap = (overrides: Partial<AuthorizationSnapshot> = {}): AuthorizationSnapshot => ({
  userProfileId: '11111111-1111-1111-1111-111111111111',
  authUserId: '22222222-2222-2222-2222-222222222222',
  email: 'ahmedmedodev@gmail.com',
  displayName: 'Ahmed',
  preferredLocale: 'EN',
  accountStatus: 'ACTIVE',
  isPlatformAdmin: true,
  isPlatformSuperAdmin: true,
  actorMinHierarchyRank: 0,
  activeCompanyId: null,
  linkedEmployeeId: null,
  linkedOwnerIds: [],
  accessibleCompanies: [],
  permissions: new Set(['organization.company.view', 'rbac.role.view']),
  permissionSources: [],
  scopes: [],
  roleCodes: ['platform_super_admin'],
  ...overrides,
})

describe('signInFn & switchActiveCompanyFn', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSignOut.mockResolvedValue({ error: null })
    mockUpdate.mockResolvedValue({})
    mockGetLocaleFromCookie.mockReturnValue(null)
    // Simulate incoming HTTP request having no session cookies yet
    mockGetSessionAuthContext.mockResolvedValue(null)
  })

  it('succeeds by resolving RBAC from verified result.user.id even when incoming request cookies are empty', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: { id: '22222222-2222-2222-2222-222222222222', email_confirmed_at: '2026-12-26T20:00:00Z' } },
      error: null,
    })
    mockFindUnique.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      accountStatus: 'ACTIVE',
    })
    mockGetAuthContextForUser.mockResolvedValue(makeSnap())

    const res = await signInFn({
      data: { email: 'ahmedmedodev@gmail.com', password: 'secret-password' },
    })

    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.user.email).toBe('ahmedmedodev@gmail.com')
      expect(res.user.isPlatformSuperAdmin).toBe(true)
      expect(res.user.roleCodes).toEqual(['platform_super_admin'])
    }
    expect(mockGetAuthContextForUser).toHaveBeenCalledWith('22222222-2222-2222-2222-222222222222')
    expect(mockGetSessionAuthContext).not.toHaveBeenCalled()
    expect(mockSignOut).not.toHaveBeenCalled()
    expect(mockInvalidateUserAuthzCache).toHaveBeenCalledWith('11111111-1111-1111-1111-111111111111')
    expect(mockSetLocaleCookie).toHaveBeenCalledWith('EN')
  })

  it('returns PROFILE_LOAD_FAILED message instead of NO_ROLE_ASSIGNED when auth context is null', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: { id: '22222222-2222-2222-2222-222222222222', email_confirmed_at: '2026-12-26T20:00:00Z' } },
      error: null,
    })
    mockFindUnique.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      accountStatus: 'ACTIVE',
    })
    mockGetAuthContextForUser.mockResolvedValue(null)

    const res = await signInFn({
      data: { email: 'ahmedmedodev@gmail.com', password: 'secret-password' },
    })

    expect(res).toEqual({
      ok: false,
      error: 'Could not load your account profile. Please try again.',
    })
    expect(mockSignOut).toHaveBeenCalledTimes(1)
  })

  it('returns NO_ROLE_ASSIGNED when user has no platform admin flag and empty roleCodes', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: { id: '22222222-2222-2222-2222-222222222222', email_confirmed_at: '2026-12-26T20:00:00Z' } },
      error: null,
    })
    mockFindUnique.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      accountStatus: 'ACTIVE',
    })
    mockGetAuthContextForUser.mockResolvedValue(
      makeSnap({ isPlatformAdmin: false, isPlatformSuperAdmin: false, roleCodes: [] }),
    )

    const res = await signInFn({
      data: { email: 'user@example.com', password: 'secret-password' },
    })

    expect(res).toEqual({
      ok: false,
      error: 'This account does not have an assigned role.',
    })
    expect(mockSignOut).toHaveBeenCalledTimes(1)
  })

  it('returns invalid credentials error when Supabase sign-in fails', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: 'Invalid login credentials' },
    })

    const res = await signInFn({
      data: { email: 'ahmedmedodev@gmail.com', password: 'wrong' },
    })

    expect(res).toEqual({ ok: false, error: 'Invalid email or password.' })
    expect(mockFindUnique).not.toHaveBeenCalled()
  })

  it('returns inactive account error when profile is missing or not ACTIVE', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: { id: '22222222-2222-2222-2222-222222222222', email_confirmed_at: '2026-12-26T20:00:00Z' } },
      error: null,
    })
    mockFindUnique.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      accountStatus: 'SUSPENDED',
    })

    const res = await signInFn({
      data: { email: 'ahmedmedodev@gmail.com', password: 'secret-password' },
    })

    expect(res).toEqual({
      ok: false,
      error: 'This account is not active or has no profile assigned.',
    })
    expect(mockSignOut).toHaveBeenCalledTimes(1)
  })

  it('switchActiveCompanyFn resolves updated context via getAuthContextForUser without re-reading auth cookies', async () => {
    const companyId = '44444444-4444-4444-4444-444444444444'
    const snap = makeSnap({
      accessibleCompanies: [
        { id: companyId, code: 'C1', legalNameEn: 'Co', legalNameAr: 'شركة', status: 'ACTIVE' },
      ],
      activeCompanyId: companyId,
    })
    mockRequireAuthenticatedContext.mockResolvedValue(snap)
    mockGetAuthContextForUser.mockResolvedValue(snap)

    const dto = await switchActiveCompanyFn({ data: { companyId } })
    expect(dto.activeCompanyId).toBe(companyId)
    expect(mockSetActiveCompanyCookie).toHaveBeenCalledWith(companyId)
    expect(mockGetAuthContextForUser).toHaveBeenCalledWith(snap.authUserId, companyId)
    expect(mockGetSessionAuthContext).not.toHaveBeenCalled()
  })
})
