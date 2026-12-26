import { Link, useRouterState } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Home, LayoutDashboard, Menu, Search, UserCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { isRouteActive } from './admin-nav-config'

export function AdminBottomNav({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { t } = useTranslation(['nav', 'common'])
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const setCommandPaletteOpen = useAdminUiStore((s) => s.setCommandPaletteOpen)

  const links = [
    { to: '/admin', labelKey: 'dashboard', icon: LayoutDashboard, exact: true },
    { to: '/admin/properties', labelKey: 'properties', icon: Home, exact: false },
    { to: '/admin/owners', labelKey: 'ownersList', icon: UserCheck, exact: false },
  ] as const

  return (
    <nav
      aria-label={t('ui.mobileNavigation', { ns: 'common' })}
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur-md lg:hidden"
    >
      <div className="grid h-15 grid-cols-5 items-center px-1">
        {links.map((item) => {
          const Icon = item.icon
          const active = isRouteActive(pathname, item.to, item.exact)
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                'relative flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium transition-colors',
                active ? 'text-ink-deep dark:text-foreground' : 'text-muted-foreground',
              )}
            >
              {active && (
                <span
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-canary-deep"
                  aria-hidden="true"
                />
              )}
              <Icon className={cn('h-4.5 w-4.5', active && 'text-cobalt')} />
              <span className="max-w-[68px] truncate">{t(item.labelKey)}</span>
            </Link>
          )
        })}

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <Search className="h-4.5 w-4.5" />
          <span>{t('app.search', { ns: 'common' }).replace(/…|\.\.\./g, '')}</span>
        </button>

        <button
          type="button"
          onClick={onOpenMenu}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <Menu className="h-4.5 w-4.5" />
          <span>{t('ui.menu', { ns: 'common' })}</span>
        </button>
      </div>
    </nav>
  )
}
