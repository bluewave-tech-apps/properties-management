import type { ReactNode } from 'react'
import type { AuthUserDTO } from '@/core/auth/supabase-server'

export function hasClientPermission(user: AuthUserDTO | null | undefined, code: string): boolean {
  if (!user) return false
  if (user.isPlatformSuperAdmin) return true
  return user.permissions.includes(code)
}

export function PermissionGate({
  user,
  permission,
  anyOf,
  fallback = null,
  children,
}: {
  user: AuthUserDTO | null | undefined
  permission?: string
  anyOf?: readonly string[]
  fallback?: ReactNode
  children: ReactNode
}) {
  const allowed = permission
    ? hasClientPermission(user, permission)
    : anyOf
      ? anyOf.some((code) => hasClientPermission(user, code))
      : Boolean(user)
  return <>{allowed ? children : fallback}</>
}
