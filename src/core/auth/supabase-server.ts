import { createServerClient } from '@supabase/ssr'
import { getCookies, setCookie } from '@tanstack/react-start/server'
import type { User } from '@supabase/supabase-js'
import { getAuthEnv } from '../env'
import { AppError } from '@/shared'
import {
  PrismaAuthorizationService,
  type AccessibleCompanySummary,
  type AuthorizationSnapshot,
} from '@/modules/rbac/infrastructure/prisma-authorization-service'

export const ACTIVE_COMPANY_COOKIE = 'pm_active_company_id'

export interface AuthUserDTO {
  readonly id: string
  readonly userProfileId: string
  readonly email: string
  readonly displayName: string
  readonly preferredLocale: 'EN' | 'AR'
  readonly role: string
  readonly isPlatformAdmin: boolean
  readonly isPlatformSuperAdmin: boolean
  readonly activeCompanyId: string | null
  readonly accessibleCompanies: readonly AccessibleCompanySummary[]
  readonly permissions: readonly string[]
  readonly roleCodes: readonly string[]
}

export function createSupabaseServerClient() {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = getAuthEnv()
  const isProd = process.env.NODE_ENV === 'production'

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        const record = getCookies()
        return Object.entries(record).map(([name, value]) => ({ name, value }))
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          setCookie(name, value, {
            ...options,
            httpOnly: options.httpOnly ?? true,
            sameSite: options.sameSite ?? 'lax',
            secure: isProd ? true : (options.secure ?? false),
            path: options.path ?? '/',
          })
        }
      },
    },
  })
}

export function getRequestedCompanyIdFromCookie(): string | null {
  try {
    const cookies = getCookies()
    const val = cookies[ACTIVE_COMPANY_COOKIE]
    return val && val.length > 0 ? val : null
  } catch {
    return null
  }
}

export function setActiveCompanyCookie(companyId: string): void {
  const isProd = process.env.NODE_ENV === 'production'
  setCookie(ACTIVE_COMPANY_COOKIE, companyId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
}

export async function getCurrentUser(): Promise<User | null> {
  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase.auth.getUser()
  if (error) return null
  return data.user
}

export async function getAuthContextForUser(
  authUserId: string,
  explicitCompanyId?: string | null,
): Promise<AuthorizationSnapshot | null> {
  const authz = new PrismaAuthorizationService()
  const requested = explicitCompanyId ?? getRequestedCompanyIdFromCookie()
  return authz.resolveByAuthUserId(authUserId, requested)
}

export async function getSessionAuthContext(
  explicitCompanyId?: string | null,
): Promise<AuthorizationSnapshot | null> {
  const user = await getCurrentUser()
  if (!user) return null
  return getAuthContextForUser(user.id, explicitCompanyId)
}

export function toAuthUserDTO(snap: AuthorizationSnapshot): AuthUserDTO {
  return {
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
  }
}

export async function requireAuthenticatedContext(
  explicitCompanyId?: string | null,
): Promise<AuthorizationSnapshot> {
  const ctx = await getSessionAuthContext(explicitCompanyId)
  if (!ctx) {
    throw AppError.unauthorized('Please sign in to continue.')
  }
  if (ctx.accountStatus !== 'ACTIVE') {
    throw AppError.domain('ACCOUNT_SUSPENDED', 'Your account is not active.')
  }
  return ctx
}

/**
 * Strict DB-backed RBAC check replacing the legacy binary `app_metadata.role === 'admin'`.
 */
export async function requirePermission(
  permissionCode: string,
  options?: { companyId?: string | null },
): Promise<AuthorizationSnapshot> {
  const ctx = await requireAuthenticatedContext(options?.companyId)
  if (ctx.isPlatformSuperAdmin) return ctx
  if (!ctx.permissions.has(permissionCode)) {
    throw AppError.domain(
      'INSUFFICIENT_PERMISSION',
      `Permission "${permissionCode}" is required for this action.`,
    )
  }
  return ctx
}

export async function requireAnyPermission(
  permissionCodes: readonly string[],
  options?: { companyId?: string | null },
): Promise<AuthorizationSnapshot> {
  const ctx = await requireAuthenticatedContext(options?.companyId)
  if (ctx.isPlatformSuperAdmin) return ctx
  const ok = permissionCodes.some((c) => ctx.permissions.has(c))
  if (!ok) {
    throw AppError.domain(
      'INSUFFICIENT_PERMISSION',
      'You do not have permission to perform this action.',
    )
  }
  return ctx
}

/**
 * Refactored `requireAdmin()` delegating strictly to database-backed RBAC.
 * Grants access only if the authenticated user has an active DB role with platform
 * admin status or property/customer/org admin permissions.
 */
export async function requireAdmin(): Promise<AuthorizationSnapshot> {
  const ctx = await requireAuthenticatedContext()
  if (ctx.isPlatformAdmin || ctx.permissions.size > 0) {
    return ctx
  }
  throw AppError.forbidden('An active authorized role is required for this action.')
}

export function requireCompanyContext(ctx: AuthorizationSnapshot): string {
  if (!ctx.activeCompanyId) {
    throw AppError.domain(
      'SCOPE_OUTSIDE_COMPANY',
      'Please select or create an active company context first.',
    )
  }
  return ctx.activeCompanyId
}
