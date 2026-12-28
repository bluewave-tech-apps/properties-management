import i18n from './config'
import { publicEnv } from '@/core/env'
import { toHtmlLang } from './types'
import type { AppLocale, HtmlLang } from './types'

/** Accepts any namespace-branded react-i18next `t` function. */
type AnyTFunction = (...args: never[]) => unknown

export const AR_INTL_LOCALE = 'ar-u-ca-gregory-nu-arab'
export const EN_INTL_LOCALE = 'en-US'

export function getIntlLocale(locale: AppLocale | HtmlLang | string): string {
  return toHtmlLang(locale) === 'ar' ? AR_INTL_LOCALE : EN_INTL_LOCALE
}

export function formatNumber(
  value: number | string | null | undefined,
  locale: AppLocale | HtmlLang | string,
  options?: Intl.NumberFormatOptions,
): string {
  if (value === null || value === undefined || value === '') return '—'
  const num = typeof value === 'string' ? Number(value) : value
  if (!Number.isFinite(num)) return String(value)
  return new Intl.NumberFormat(getIntlLocale(locale), options).format(num)
}

export function formatInteger(
  value: number | string | null | undefined,
  locale: AppLocale | HtmlLang | string,
): string {
  return formatNumber(value, locale, { maximumFractionDigits: 0 })
}

export function formatPercent(
  value: number | string | null | undefined,
  locale: AppLocale | HtmlLang | string,
  maximumFractionDigits = 2,
): string {
  if (value === null || value === undefined || value === '') return '—'
  const num = typeof value === 'string' ? Number(value) : value
  if (!Number.isFinite(num)) return String(value)
  return new Intl.NumberFormat(getIntlLocale(locale), {
    style: 'percent',
    maximumFractionDigits,
  }).format(num / 100)
}

export function formatCurrency(
  amount: number | string | null | undefined,
  currencyCode: string | null | undefined,
  locale: AppLocale | HtmlLang | string,
): string {
  if (amount === null || amount === undefined || amount === '') return '—'
  const num = typeof amount === 'string' ? Number(amount) : amount
  if (!Number.isFinite(num)) return String(amount)
  const currency = currencyCode && /^[A-Z]{3}$/i.test(currencyCode) ? currencyCode.toUpperCase() : 'USD'
  try {
    return new Intl.NumberFormat(getIntlLocale(locale), {
      style: 'currency',
      currency,
    }).format(num)
  } catch {
    return `${formatNumber(num, locale)} ${currency}`
  }
}

export function formatMoneyCents(
  cents: number | null | undefined,
  currencyCode: string | null | undefined,
  locale: AppLocale | HtmlLang | string,
): string {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) return '—'
  return formatCurrency(cents / 100, currencyCode, locale)
}

export function formatDate(
  value: Date | string | number | null | undefined,
  locale: AppLocale | HtmlLang | string,
  options?: Intl.DateTimeFormatOptions,
): string {
  if (value === null || value === undefined || value === '') return '—'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat(
    getIntlLocale(locale),
    options ?? { year: 'numeric', month: 'short', day: 'numeric' },
  ).format(date)
}

export function formatDateTime(
  value: Date | string | number | null | undefined,
  locale: AppLocale | HtmlLang | string,
  options?: Intl.DateTimeFormatOptions,
): string {
  if (value === null || value === undefined || value === '') return '—'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat(
    getIntlLocale(locale),
    options ?? {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    },
  ).format(date)
}

/** Pick localized display string from EN/AR values with safe fallback. */
export function pickLocalized(
  en: string | null | undefined,
  ar: string | null | undefined,
  locale: AppLocale | HtmlLang | string,
): string {
  const isAr = toHtmlLang(locale) === 'ar'
  const primary = isAr ? ar : en
  const fallback = isAr ? en : ar
  if (typeof primary === 'string' && primary.trim().length > 0) return primary
  if (typeof fallback === 'string' && fallback.trim().length > 0) return fallback
  return ''
}

/**
 * Pick localized field from an object with `<base>En` / `<base>Ar` properties.
 * Example: `pickLocalizedField(company, 'legalName', locale)`
 */
export function pickLocalizedField<
  T extends Record<string, unknown>,
  TKey extends string,
>(
  record: T | null | undefined,
  baseKey: TKey,
  locale: AppLocale | HtmlLang | string,
): string {
  if (!record) return ''
  const enVal = record[`${baseKey}En`]
  const arVal = record[`${baseKey}Ar`]
  return pickLocalized(
    typeof enVal === 'string' ? enVal : null,
    typeof arVal === 'string' ? arVal : null,
    locale,
  )
}

/** Returns Arabic translated site name in AR, and PUBLIC_SITE_NAME from env in EN. */
export function getSiteName(locale: AppLocale | HtmlLang | string, translatedArName: string): string {
  return toHtmlLang(locale) === 'ar' ? translatedArName : publicEnv.PUBLIC_SITE_NAME
}

const KNOWN_ERROR_PREFIXES = [
  'UNAUTHORIZED',
  'FORBIDDEN',
  'SCOPE_OUTSIDE_COMPANY',
  'VALIDATION',
  'NOT_FOUND',
  'CONFLICT',
  'RATE_LIMITED',
  'DUPLICATE',
  'INVALID_CREDENTIALS',
  'ACCOUNT_INACTIVE',
  'PROFILE_LOAD_FAILED',
  'NO_ROLE_ASSIGNED',
  'INVALID_TOKEN',
  'EXPIRED_TOKEN',
] as const

const EXACT_ERROR_MAP: Readonly<Record<string, (typeof KNOWN_ERROR_PREFIXES)[number]>> = {
  'Invalid email or password.': 'INVALID_CREDENTIALS',
  'This account is not active or has no profile assigned.': 'ACCOUNT_INACTIVE',
  'Could not load your account profile. Please try again.': 'PROFILE_LOAD_FAILED',
  'This account does not have an assigned role.': 'NO_ROLE_ASSIGNED',
}

/** Map known backend error codes/messages to localized strings with raw fallback. */
export function translateError(
  error: unknown,
  t?: AnyTFunction,
): string {
  const resolve = t
    ? (key: string) => String((t as (k: string) => unknown)(`errors:${key}`))
    : (key: string) => String(i18n.getFixedT(i18n.language || 'ar', 'errors')(key as never))
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : ''

  const trimmed = raw.trim()
  if (!trimmed) {
    return resolve('generic')
  }

  const exactCode = EXACT_ERROR_MAP[trimmed] as (typeof KNOWN_ERROR_PREFIXES)[number] | undefined
  if (exactCode) {
    return resolve(`codes.${exactCode}`)
  }

  for (const code of KNOWN_ERROR_PREFIXES) {
    if (trimmed === code || trimmed.startsWith(`${code}:`) || trimmed.startsWith(`${code} `)) {
      return resolve(`codes.${code}`)
    }
  }

  return trimmed
}
