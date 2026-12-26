import { getCookies, setCookie } from '@tanstack/react-start/server'
import { isAppLocale, LOCALE_COOKIE_NAME } from './types'
import type { AppLocale } from './types'

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

export function getLocaleFromCookie(): AppLocale | null {
  try {
    const cookies = getCookies()
    const raw = cookies[LOCALE_COOKIE_NAME]?.toUpperCase()
    return isAppLocale(raw) ? raw : null
  } catch {
    return null
  }
}

export function setLocaleCookie(locale: AppLocale): void {
  const isProd = process.env.NODE_ENV === 'production'
  setCookie(LOCALE_COOKIE_NAME, locale, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: ONE_YEAR_SECONDS,
  })
}
