import { createServerFn } from '@tanstack/react-start'
import { getLocaleFromCookie } from './locale-cookie.server'
import { DEFAULT_LOCALE } from './types'
import type { AppLocale } from './types'

export const getInitialLocaleFn = createServerFn({ method: 'GET' }).handler(
  (): { locale: AppLocale } => {
    return { locale: getLocaleFromCookie() ?? DEFAULT_LOCALE }
  },
)
