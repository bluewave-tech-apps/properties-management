import { createServerClient } from '@supabase/ssr'
import { getCookies, setCookie } from '@tanstack/react-start/server'
import type { User } from '@supabase/supabase-js'
import { getAuthEnv } from '../env'
import { AppError } from '@/shared'

export interface AuthUserDTO {
  readonly id: string
  readonly email: string
  readonly role: string
}

export function isAdminUser(user: Pick<User, 'app_metadata'> | null | undefined): boolean {
  return user?.app_metadata.role === 'admin'
}

export function toAuthUserDTO(user: User): AuthUserDTO {
  const role = typeof user.app_metadata.role === 'string' ? user.app_metadata.role : 'user'
  return {
    id: user.id,
    email: user.email ?? '',
    role,
  }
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

export async function getCurrentUser(): Promise<User | null> {
  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase.auth.getUser()
  if (error) return null
  return data.user
}

export async function requireAdmin(): Promise<User> {
  const user = await getCurrentUser()
  if (!user) throw AppError.unauthorized('Please sign in to continue.')
  if (!isAdminUser(user)) throw AppError.forbidden('Admin role is required for this action.')
  return user
}
