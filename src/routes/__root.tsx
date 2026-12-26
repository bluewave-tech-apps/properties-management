import { useEffect, useState } from 'react'
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouterState,
  Link,
} from '@tanstack/react-router'
import { I18nextProvider } from 'react-i18next'
import { Toaster } from 'sonner'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import TanStackQueryDevtools from '../integrations/tanstack-query/devtools'
import { SiteHeader } from '@/components/layout/site-header'
import { SiteFooter } from '@/components/layout/site-footer'
import { publicEnv } from '@/core/env'
import i18n, { getDirection } from '@/core/i18n/config'
import { UI_STORAGE_KEY, useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import appCss from '../styles.css?url'
import type { QueryClient } from '@tanstack/react-query'

interface MyRouterContext {
  queryClient: QueryClient
}

const ANTI_FLASH_SCRIPT = `(function(){try{var raw=localStorage.getItem('${UI_STORAGE_KEY}');if(!raw)return;var parsed=JSON.parse(raw);var st=(parsed&&parsed.state)||{};var theme=st.theme||'light';var prefersDark=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var isDark=theme==='dark'||(theme==='system'&&prefersDark);document.documentElement.classList.toggle('dark',isDark);var loc=st.locale==='AR'?'ar':'en';document.documentElement.lang=loc;document.documentElement.dir=loc==='ar'?'rtl':'ltr';}catch(e){}})();`

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { title: `${publicEnv.PUBLIC_SITE_NAME} — Properties` },
      { name: 'description', content: 'Find your next home. Rent, buy, or sell with our expert team.' },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  errorComponent: RootErrorBoundary,
  shellComponent: RootDocument,
  component: RootLayout,
})

function RootErrorBoundary({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : 'An unexpected error occurred.'
  return (
    <div className="canvas-dot-grid flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <div className="max-w-md rounded-2xl border border-border bg-card p-8 shadow-mistral-md">
        <div className="mx-auto mb-4 inline-flex items-center rounded-full bg-ember-soft px-3 py-1 text-xs font-semibold text-ember-ink">
          Error
        </div>
        <h1 className="font-display text-xl font-semibold text-foreground">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/"
            className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            Go Home
          </Link>
        </div>
      </div>
    </div>
  )
}

function RootLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const locale = useAdminUiStore((s) => s.locale)
  const theme = useAdminUiStore((s) => s.theme)
  const isAdmin = pathname.startsWith('/admin')
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light')

  useEffect(() => {
    const lang = locale === 'AR' ? 'ar' : 'en'
    const dir = getDirection(lang)
    document.documentElement.lang = lang
    document.documentElement.dir = dir
    if (i18n.language !== lang) {
      void i18n.changeLanguage(lang)
    }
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
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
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
