import { useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Building2, Menu, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { LocaleToggle } from '@/components/ui/locale-toggle'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { publicEnv } from '@/core/env'
import { cn } from '@/lib/utils'

const NAV_LINKS = [
  { to: '/', label: 'Home', exact: true },
  { to: '/properties', label: 'Properties', exact: false },
  { to: '/services', label: 'Services', exact: false },
  { to: '/about', label: 'About', exact: false },
  { to: '/contact', label: 'Contact', exact: false },
] as const

export function SiteHeader() {
  const { t } = useTranslation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  const isActive = (to: string, exact: boolean) =>
    exact ? pathname === to : pathname === to || pathname.startsWith(`${to}/`)

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/88 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2.5 font-display text-base font-semibold tracking-tight text-foreground"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-canary text-ink-deep shadow-mistral-xs">
            <Building2 className="h-5 w-5" />
          </span>
          <span className="truncate">{publicEnv.PUBLIC_SITE_NAME}</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {NAV_LINKS.map((link) => {
            const active = isActive(link.to, link.exact)
            return (
              <Link
                key={link.to}
                to={link.to}
                className={cn(
                  'relative rounded-full px-3.5 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-cobalt-soft text-ink-deep dark:text-foreground'
                    : 'text-muted-foreground hover:bg-surface-hover hover:text-foreground',
                )}
              >
                {link.label}
                {active && (
                  <span
                    className="absolute inset-x-3.5 bottom-1 h-0.5 rounded-full bg-canary-deep"
                    aria-hidden="true"
                  />
                )}
              </Link>
            )
          })}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle className="hidden sm:inline-flex" />
          <LocaleToggle className="hidden sm:inline-flex" />
          <Button asChild size="default" className="hidden h-9 px-4 text-xs sm:inline-flex">
            <Link to="/admin">
              Admin <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          </Button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? t('ui.closeMenu', 'Close menu') : t('ui.openMenu', 'Open menu')}
            aria-expanded={mobileOpen}
            className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-surface text-foreground md:hidden"
          >
            {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-border bg-surface md:hidden"
          >
            <nav className="space-y-1 px-4 py-4" aria-label="Mobile navigation">
              {NAV_LINKS.map((link) => {
                const active = isActive(link.to, link.exact)
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                      active
                        ? 'bg-cobalt-soft font-semibold text-ink-deep dark:text-foreground'
                        : 'text-foreground/85 hover:bg-surface-hover',
                    )}
                  >
                    <span>{link.label}</span>
                    {active && <span className="h-2 w-2 rounded-full bg-canary-deep" />}
                  </Link>
                )
              })}

              <div className="my-3 h-px bg-border" />

              <div className="flex items-center justify-between gap-2 pb-2">
                <div className="flex items-center gap-2">
                  <ThemeToggle />
                  <LocaleToggle />
                </div>
                <Button asChild size="default" className="h-9 px-4 text-xs">
                  <Link to="/admin" onClick={() => setMobileOpen(false)}>
                    Admin <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                  </Link>
                </Button>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
