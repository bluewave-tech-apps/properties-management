import { isAppLocale, LOCALE_COOKIE_NAME } from './types'
import type { AppLocale } from './types'

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

export function readLocaleCookie(): AppLocale | null {
  if (typeof document === 'undefined') return null
  const prefix = `${LOCALE_COOKIE_NAME}=`
  const parts = document.cookie.split(';')
  for (const part of parts) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      const raw = decodeURIComponent(trimmed.slice(prefix.length)).toUpperCase()
      return isAppLocale(raw) ? raw : null
    }
  }
  return null
}

export function writeLocaleCookie(locale: AppLocale): void {
  if (typeof document === 'undefined') return
  document.cookie = `${LOCALE_COOKIE_NAME}=${encodeURIComponent(locale)}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax`
}
