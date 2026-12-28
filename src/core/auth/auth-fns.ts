import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  createSupabaseServerClient,
  getAuthContextForUser,
  getSessionAuthContext,
  requireAuthenticatedContext,
  setActiveCompanyCookie,
  toAuthUserDTO,
} from './supabase-server'
import type { AuthUserDTO } from './supabase-server'
import { getPrisma } from '@/core/db/prisma'
import { getLocaleFromCookie, setLocaleCookie } from '@/core/i18n/locale-cookie.server'
import { invalidateUserAuthzCache } from '@/modules/rbac/infrastructure/prisma-authorization-service'

export const SignInSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export const getCurrentUserFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AuthUserDTO | null> => {
    try {
      const ctx = await getSessionAuthContext()
      if (!ctx) return null
      if (ctx.accountStatus !== 'ACTIVE') return null
      if (!ctx.isPlatformAdmin && ctx.roleCodes.length === 0) return null
      return toAuthUserDTO(ctx)
    } catch {
      return null
    }
  },
)

export const signInFn = createServerFn({ method: 'POST' })
  .validator(SignInSchema)
  .handler(async ({ data }): Promise<{ ok: true; user: AuthUserDTO } | { ok: false; error: string }> => {
    const supabase = createSupabaseServerClient()
    const { data: result, error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    })

    if (error) {
      return { ok: false, error: 'Invalid email or password.' }
    }

    const prisma = getPrisma()
    const profile = await prisma.userProfile.findUnique({
      where: { authUserId: result.user.id },
      select: { id: true, accountStatus: true },
    })

    if (!profile || profile.accountStatus !== 'ACTIVE') {
      await supabase.auth.signOut()
      return { ok: false, error: 'This account is not active or has no profile assigned.' }
    }

    // Record last login timestamp
    await prisma.userProfile.update({
      where: { id: profile.id },
      data: { lastLoginAt: new Date(), isVerified: Boolean(result.user.email_confirmed_at) },
    })

    invalidateUserAuthzCache(profile.id)
    const ctx = await getAuthContextForUser(result.user.id)
    if (!ctx) {
      await supabase.auth.signOut()
      return { ok: false, error: 'Could not load your account profile. Please try again.' }
    }
    if (!ctx.isPlatformAdmin && ctx.roleCodes.length === 0) {
      await supabase.auth.signOut()
      return { ok: false, error: 'This account does not have an assigned role.' }
    }

    if (ctx.activeCompanyId) {
      setActiveCompanyCookie(ctx.activeCompanyId)
    }

    if (!getLocaleFromCookie()) {
      setLocaleCookie(ctx.preferredLocale)
    }

    return { ok: true, user: toAuthUserDTO(ctx) }
  })

export const switchActiveCompanyFn = createServerFn({ method: 'POST' })
  .validator(z.object({ companyId: z.string().uuid() }))
  .handler(async ({ data }): Promise<AuthUserDTO> => {
    const ctx = await requireAuthenticatedContext(data.companyId)
    const allowed = ctx.accessibleCompanies.some((c) => c.id === data.companyId)
    if (!allowed) {
      throw new Error('SCOPE_OUTSIDE_COMPANY: You do not have access to this company.')
    }
    setActiveCompanyCookie(data.companyId)
    invalidateUserAuthzCache(ctx.userProfileId)
    const updated = await getAuthContextForUser(ctx.authUserId, data.companyId)
    if (!updated) throw new Error('UNAUTHORIZED')
    return toAuthUserDTO(updated)
  })

export const updateLocalePreferenceFn = createServerFn({ method: 'POST' })
  .validator(z.object({ locale: z.enum(['EN', 'AR']) }))
  .handler(async ({ data }) => {
    const ctx = await requireAuthenticatedContext()
    await getPrisma().userProfile.update({
      where: { id: ctx.userProfileId },
      data: { preferredLocale: data.locale },
    })
    invalidateUserAuthzCache(ctx.userProfileId)
    setLocaleCookie(data.locale)
    return { ok: true as const, locale: data.locale }
  })

export const signOutFn = createServerFn({ method: 'POST' }).handler(async () => {
  const supabase = createSupabaseServerClient()
  await supabase.auth.signOut()
  return { ok: true as const }
})
