import { useMemo } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import {
  Bell,
  Building2,
  Check,
  ChevronRight,
  ChevronsUpDown,
  ExternalLink,
  LogOut,
  Menu,
  Search,
} from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { LocaleToggle } from '@/components/ui/locale-toggle'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { cn } from '@/lib/utils'
import { formatInteger, pickLocalized } from '@/core/i18n/format'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { findActiveTrail } from './admin-nav-config'
import type { NavNode } from './admin-nav-config'

interface CompanyItem {
  id: string
  code: string
  legalNameEn: string
  legalNameAr: string
}

interface NotificationItem {
  id: string
  title?: string | null
  message?: string | null
  isRead?: boolean
}

interface AdminHeaderProps {
  navTree: NavNode[]
  userEmail: string
  activeCompanyId: string | null
  accessibleCompanies: ReadonlyArray<CompanyItem>
  unreadCount: number
  notifications: NotificationItem[]
  onOpenMobileMenu: () => void
  onCompanyChange: (companyId: string) => void
  onSignOut: () => void
}

export function AdminHeader({
  navTree,
  userEmail,
  activeCompanyId,
  accessibleCompanies,
  unreadCount,
  notifications,
  onOpenMobileMenu,
  onCompanyChange,
  onSignOut,
}: AdminHeaderProps) {
  const { t } = useTranslation(['common', 'nav'])
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const locale = useAdminUiStore((s) => s.locale)
  const setCommandPaletteOpen = useAdminUiStore((s) => s.setCommandPaletteOpen)
  const tNav = (labelKey: string) => {
    const clean = labelKey.startsWith('nav.') ? labelKey.slice(4) : labelKey
    return t(clean as never, { ns: 'nav', defaultValue: clean })
  }

  const { breadcrumbs } = useMemo(() => findActiveTrail(navTree, pathname), [navTree, pathname])
  const activeCompany = useMemo(
    () => accessibleCompanies.find((c) => c.id === activeCompanyId) ?? accessibleCompanies[0],
    [accessibleCompanies, activeCompanyId],
  )

  const initials = userEmail.slice(0, 2).toUpperCase()

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-surface/88 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1800px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        {/* Logical start: Mobile trigger + dynamic breadcrumbs */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label={t('ui.openMenu', 'Open menu')}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-surface text-foreground transition hover:bg-surface-hover lg:hidden"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>

          <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-sm md:flex">
            {breadcrumbs.length === 0 ? (
              <span className="font-display font-semibold text-foreground">{t('app.admin')}</span>
            ) : (
              breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1
                return (
                  <div key={crumb.id} className="flex min-w-0 items-center gap-1.5">
                    {idx > 0 && (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-subtle rtl:rotate-180" />
                    )}
                    {isLast || !crumb.to ? (
                      <span
                        className={cn(
                          'truncate',
                          isLast
                            ? 'font-display font-semibold text-foreground'
                            : 'text-muted-foreground',
                        )}
                      >
                        {tNav(crumb.labelKey)}
                      </span>
                    ) : (
                      <Link
                        to={crumb.to}
                        className="truncate text-muted-foreground transition hover:text-cobalt"
                      >
                        {tNav(crumb.labelKey)}
                      </Link>
                    )}
                  </div>
                )
              })
            )}
          </nav>

          {/* Compact current page label on mobile */}
          <span className="truncate font-display text-sm font-semibold text-foreground md:hidden">
            {breadcrumbs.length > 0
              ? tNav(breadcrumbs[breadcrumbs.length - 1]!.labelKey)
              : t('app.admin')}
          </span>
        </div>

        {/* Logical end: Utilities & controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Quick Jump / Command Palette */}
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="hidden h-9 items-center gap-2 rounded-lg border border-border bg-surface-subtle/70 px-3 text-xs text-muted-foreground transition hover:border-hairline-strong hover:bg-surface hover:text-foreground sm:inline-flex"
            aria-label={t('ui.quickJump', 'Quick jump')}
          >
            <Search className="h-3.5 w-3.5 text-cobalt" />
            <span className="hidden lg:inline">{t('ui.quickJump', 'Quick jump…')}</span>
            <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
              ⌘K
            </kbd>
          </button>

          {/* Custom Company Switcher Dropdown */}
          {accessibleCompanies.length > 0 && activeCompany && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={t('app.selectCompany')}
                  className="inline-flex h-9 max-w-[140px] items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground shadow-mistral-xs transition hover:bg-surface-hover sm:max-w-[210px]"
                >
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-cobalt" />
                  <span className="hidden truncate sm:inline">
                    {pickLocalized(activeCompany.legalNameEn, activeCompany.legalNameAr, locale)}
                  </span>
                  <span className="truncate sm:hidden">{activeCompany.code}</span>
                  <ChevronsUpDown className="h-3 w-3 shrink-0 text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>{t('ui.switchCompany', 'Switch company')}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {accessibleCompanies.map((c) => {
                  const selected = c.id === activeCompanyId
                  return (
                    <DropdownMenuItem
                      key={c.id}
                      onClick={() => {
                        if (!selected) onCompanyChange(c.id)
                      }}
                      className="justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">
                          {pickLocalized(c.legalNameEn, c.legalNameAr, locale)}
                        </div>
                        <div className="text-[11px] text-muted-foreground">{c.code}</div>
                      </div>
                      {selected && <Check className="h-4 w-4 shrink-0 text-cobalt" />}
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <ThemeToggle />
          <LocaleToggle persistServer className="hidden sm:inline-flex" />

          {/* Notifications preview popover */}
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={t('app.notifications')}
                className="relative grid h-9 w-9 place-items-center rounded-lg border border-border bg-surface text-foreground shadow-mistral-xs transition hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt/40"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-ember px-1 text-[10px] font-bold text-white shadow-xs">
                    {unreadCount > 99 ? `${formatInteger(99, locale)}+` : formatInteger(unreadCount, locale)}
                  </span>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-0">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <span className="font-display text-sm font-semibold text-foreground">
                  {t('ui.recentNotifications', 'Recent notifications')}
                </span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-ember-soft px-2 py-0.5 text-[10px] font-semibold text-ember-ink">
                    {formatInteger(unreadCount, locale)}
                  </span>
                )}
              </div>
              <div className="max-h-72 divide-y divide-border overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                    {t('ui.noNotifications', "You're all caught up")}
                  </div>
                ) : (
                  notifications.slice(0, 5).map((n) => (
                    <div key={n.id} className="flex items-start gap-2.5 px-4 py-3 text-xs">
                      <span
                        className={cn(
                          'mt-1 h-2 w-2 shrink-0 rounded-full',
                          n.isRead ? 'bg-border' : 'bg-ember',
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-foreground">
                          {n.title || t('app.notifications')}
                        </div>
                        {n.message && (
                          <p className="mt-0.5 line-clamp-2 text-muted-foreground">{n.message}</p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="border-t border-border p-2">
                <Link
                  to="/admin/notifications"
                  className="block rounded-lg px-3 py-1.5 text-center text-xs font-medium text-cobalt transition hover:bg-cobalt-soft"
                >
                  {t('ui.viewAllNotifications', 'View all notifications')}
                </Link>
              </div>
            </PopoverContent>
          </Popover>

          {/* User Account Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t('ui.account', 'Account')}
                className="flex items-center gap-2 rounded-full p-0.5 transition hover:ring-2 hover:ring-cobalt/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt/40"
              >
                <Avatar className="h-9 w-9 border-2 border-canary/70">
                  <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="normal-case tracking-normal">
                <div className="text-xs font-semibold text-foreground">{t('app.admin')}</div>
                <div className="truncate text-[11px] font-normal text-muted-foreground">
                  {userEmail}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/" className="flex w-full items-center gap-2">
                  <ExternalLink className="h-4 w-4 text-muted-foreground" />
                  {t('app.viewSite')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/admin/notifications" className="flex w-full items-center gap-2">
                  <Bell className="h-4 w-4 text-muted-foreground" />
                  {t('app.notifications')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <div className="px-2 py-1 sm:hidden">
                <LocaleToggle persistServer className="w-full justify-center" />
              </div>
              <DropdownMenuItem
                onClick={onSignOut}
                className="text-destructive focus:bg-tint-coral focus:text-tint-coral-ink"
              >
                <LogOut className="h-4 w-4" />
                {t('app.signOut')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
