import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  createSupabaseServerClient,
  getCurrentUser,
  isAdminUser,
  toAuthUserDTO,
} from './supabase-server'
import type { AuthUserDTO } from './supabase-server'

export const SignInSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export const getCurrentUserFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AuthUserDTO | null> => {
    try {
      const user = await getCurrentUser()
      if (!user || !isAdminUser(user)) return null
      return toAuthUserDTO(user)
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

    if (!isAdminUser(result.user)) {
      await supabase.auth.signOut()
      return { ok: false, error: 'This account does not have admin access.' }
    }

    return { ok: true, user: toAuthUserDTO(result.user) }
  })

export const signOutFn = createServerFn({ method: 'POST' }).handler(async () => {
  const supabase = createSupabaseServerClient()
  await supabase.auth.signOut()
  return { ok: true as const }
})
