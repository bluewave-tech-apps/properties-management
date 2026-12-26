import { useEffect, useState } from 'react'
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouterState,
  Link,
} from '@tanstack/react-router'
import { I18nextProvider, useTranslation } from 'react-i18next'
import { Toaster } from 'sonner'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import TanStackQueryDevtools from '../integrations/tanstack-query/devtools'
import { SiteHeader } from '@/components/layout/site-header'
import { SiteFooter } from '@/components/layout/site-footer'
import i18n, { getDirection, setI18nLanguage } from '@/core/i18n/config'
import { getSiteName } from '@/core/i18n/format'
import { getInitialLocaleFn } from '@/core/i18n/locale-fns'
import { DEFAULT_LOCALE, LOCALE_COOKIE_NAME, toHtmlLang } from '@/core/i18n/types'
import { UI_STORAGE_KEY, useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import appCss from '../styles.css?url'
import type { QueryClient } from '@tanstack/react-query'
import type { AppLocale } from '@/core/i18n/types'

interface MyRouterContext {
  queryClient: QueryClient
  initialLocale?: AppLocale
}

const ANTI_FLASH_SCRIPT = `(function(){try{var raw=localStorage.getItem('${UI_STORAGE_KEY}');var parsed=raw?JSON.parse(raw):null;var st=(parsed&&parsed.state)||{};var theme=st.theme||'light';var prefersDark=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var isDark=theme==='dark'||(theme==='system'&&prefersDark);document.documentElement.classList.toggle('dark',isDark);var m=document.cookie.match(/(?:^|;\\s*)${LOCALE_COOKIE_NAME}=([^;]+)/);var cLoc=m?decodeURIComponent(m[1]).toUpperCase():null;var loc=(cLoc==='AR'||cLoc==='EN')?cLoc:(st.locale==='EN'?'EN':'AR');var lang=loc==='AR'?'ar':'en';document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';}catch(e){document.documentElement.lang='ar';document.documentElement.dir='rtl';}})();`

export const Route = createRootRouteWithContext<MyRouterContext>()({
  beforeLoad: async () => {
    try {
      const { locale } = await getInitialLocaleFn()
      return { initialLocale: locale }
    } catch {
      return { initialLocale: DEFAULT_LOCALE }
    }
  },
  head: ({ match }) => {
    const locale = match.context.initialLocale ?? DEFAULT_LOCALE
    const lang = toHtmlLang(locale)
    const siteName = getSiteName(locale, i18n.getFixedT(lang, 'common')('app.name'))
    const title = i18n.getFixedT(lang, 'public')('meta.defaultTitle', { siteName })
    const description = i18n.getFixedT(lang, 'public')('meta.defaultDescription')
    return {
      meta: [
        { charSet: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { title },
        { name: 'description', content: description },
      ],
      links: [{ rel: 'stylesheet', href: appCss }],
    }
  },
  errorComponent: RootErrorBoundary,
  shellComponent: RootDocument,
  component: RootLayout,
})

function RootErrorBoundary({ error }: { error: unknown }) {
  const { t } = useTranslation('common')
  const message = error instanceof Error ? error.message : t('app.unexpectedError')
  return (
    <div className="canvas-dot-grid flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <div className="max-w-md rounded-2xl border border-border bg-card p-8 shadow-mistral-md">
        <div className="mx-auto mb-4 inline-flex items-center rounded-full bg-ember-soft px-3 py-1 text-xs font-semibold text-ember-ink">
          {t('app.error')}
        </div>
        <h1 className="font-display text-xl font-semibold text-foreground">
          {t('app.somethingWentWrong')}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/"
            className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            {t('app.goHome')}
          </Link>
        </div>
      </div>
    </div>
  )
}

function RootLayout() {
  const { initialLocale = DEFAULT_LOCALE } = Route.useRouteContext()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const locale = useAdminUiStore((s) => s.locale)
  const setLocale = useAdminUiStore((s) => s.setLocale)
  const theme = useAdminUiStore((s) => s.theme)
  const isAdmin = pathname.startsWith('/admin')
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light')

  // Sync SSR cookie locale into store on first mount
  useEffect(() => {
    setI18nLanguage(initialLocale)
    if (useAdminUiStore.getState().locale !== initialLocale) {
      setLocale(initialLocale)
    }
  }, [initialLocale, setLocale])

  useEffect(() => {
    setI18nLanguage(locale)
  }, [locale])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && media.matches)
      document.documentElement.classList.toggle('dark', isDark)
      setResolvedTheme(isDark ? 'dark' : 'light')
    }
    apply()
    if (theme === 'system') {
      media.addEventListener('change', apply)
      return () => media.removeEventListener('change', apply)
    }
  }, [theme])

  return (
    <I18nextProvider i18n={i18n}>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        {!isAdmin && <SiteHeader />}
        <main className="flex-1">
          <Outlet />
        </main>
        {!isAdmin && <SiteFooter />}
      </div>
      <Toaster
        richColors
        theme={resolvedTheme}
        position={locale === 'AR' ? 'top-left' : 'top-right'}
      />
    </I18nextProvider>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  const initialLocale = Route.useRouteContext({
    select: (ctx) => ctx.initialLocale ?? DEFAULT_LOCALE,
  })
  const htmlLang = toHtmlLang(initialLocale)
  const dir = getDirection(htmlLang)

  // Keep server-side singleton aligned during SSR render
  if (typeof window === 'undefined' && i18n.language !== htmlLang) {
    void i18n.changeLanguage(htmlLang)
  }

  return (
    <html lang={htmlLang} dir={dir} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ANTI_FLASH_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        {children}
        {import.meta.env.DEV && (
          <TanStackDevtools
            config={{ position: 'bottom-right' }}
            plugins={[
              { name: 'Tanstack Router', render: <TanStackRouterDevtoolsPanel /> },
              TanStackQueryDevtools,
            ]}
          />
        )}
        <Scripts />
      </body>
    </html>
  )
}
