import { useEffect } from 'react'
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
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import appCss from '../styles.css?url'
import type { QueryClient } from '@tanstack/react-query'

interface MyRouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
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
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <div className="max-w-md rounded-xl border border-red-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold text-red-700">Something went wrong</h1>
        <p className="mt-2 text-sm text-emerald-900/70">{message}</p>
        <div className="mt-5 flex justify-center gap-3">
          <Link to="/" className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800">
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
  const isAdmin = pathname.startsWith('/admin')

  useEffect(() => {
    const lang = locale === 'AR' ? 'ar' : 'en'
    const dir = getDirection(lang)
    document.documentElement.lang = lang
    document.documentElement.dir = dir
    if (i18n.language !== lang) {
      void i18n.changeLanguage(lang)
    }
  }, [locale])

  return (
    <I18nextProvider i18n={i18n}>
      <div className="flex min-h-screen flex-col bg-[#f6faf7]">
        {!isAdmin && <SiteHeader />}
        <main className="flex-1">
          <Outlet />
        </main>
        {!isAdmin && <SiteFooter />}
      </div>
      <Toaster richColors position={locale === 'AR' ? 'top-left' : 'top-right'} />
    </I18nextProvider>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <head>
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
