export type AppLocale = 'AR' | 'EN'
export type HtmlLang = 'ar' | 'en'
export type Direction = 'rtl' | 'ltr'

export const DEFAULT_LOCALE: AppLocale = 'AR'
export const DEFAULT_HTML_LANG: HtmlLang = 'ar'
export const LOCALE_COOKIE_NAME = 'pm_locale'

export const I18N_NAMESPACES = [
  'common',
  'nav',
  'public',
  'admin',
  'properties',
  'owners',
  'org',
  'employees',
  'rbac',
  'governance',
  'validation',
  'errors',
] as const

export type I18nNamespace = (typeof I18N_NAMESPACES)[number]

export function isAppLocale(value: unknown): value is AppLocale {
  return value === 'AR' || value === 'EN'
}

export function toHtmlLang(locale: AppLocale | string): HtmlLang {
  return String(locale).toUpperCase().startsWith('AR') ? 'ar' : 'en'
}

export function toAppLocale(lang: HtmlLang | string): AppLocale {
  return String(lang).toLowerCase().startsWith('ar') ? 'AR' : 'EN'
}

export function getDirection(locale: AppLocale | HtmlLang | string): Direction {
  return String(locale).toLowerCase().startsWith('ar') ? 'rtl' : 'ltr'
}
