import { useEffect, useMemo, useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Building2,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Star,
  X,
} from 'lucide-react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { publicEnv } from '@/core/env'
import { cn } from '@/lib/utils'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import {
  ACCENT_BADGE_CLASSES,
  filterNavByQuery,
  findActiveTrail,
  flattenNavLinks,
  isRouteActive,
} from './admin-nav-config'
import type { NavNode } from './admin-nav-config'

function useNavTranslator() {
  const { t } = useTranslation(['common', 'nav'])
  const tNav = (labelKey: string) => {
    const clean = labelKey.startsWith('nav.') ? labelKey.slice(4) : labelKey
    return t(clean as never, { ns: 'nav', defaultValue: clean })
  }
  return { t, tNav }
}

interface AdminSidebarProps {
  navTree: NavNode[]
  unreadCount: number
  mobileOpen: boolean
  onCloseMobile: () => void
  userName?: string
  userEmail: string
}

function SidebarBrand({
  collapsed,
  onToggleCollapse,
  onCloseMobile,
  isMobile,
}: {
  collapsed: boolean
  onToggleCollapse?: () => void
  onCloseMobile?: () => void
  isMobile?: boolean
}) {
  const { t } = useNavTranslator()
  return (
    <div
      className={cn(
        'flex h-16 shrink-0 items-center border-b border-sidebar-border px-3',
        collapsed && !isMobile ? 'justify-center' : 'justify-between gap-2 px-4',
      )}
    >
      <Link
        to="/admin"
        onClick={isMobile ? onCloseMobile : undefined}
        className={cn(
          'flex min-w-0 items-center gap-2.5 text-ink-deep dark:text-foreground',
          collapsed && !isMobile && 'justify-center',
        )}
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-canary text-ink-deep shadow-mistral-xs">
          <Building2 className="h-5 w-5" />
        </span>
        {(!collapsed || isMobile) && (
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-semibold leading-tight tracking-tight">
              {publicEnv.PUBLIC_SITE_NAME}
            </div>
            <div className="truncate text-[10px] font-medium uppercase tracking-wider text-sidebar-muted">
              {t('app.admin')}
            </div>
          </div>
        )}
      </Link>

      {isMobile ? (
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label={t('ui.closeMenu', 'Close menu')}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sidebar-muted transition hover:bg-sidebar-hover hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      ) : (
        !collapsed &&
        onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={t('ui.collapseSidebar', 'Collapse sidebar')}
            title={t('ui.collapseSidebar', 'Collapse sidebar')}
            className="hidden h-8 w-8 shrink-0 place-items-center rounded-lg text-sidebar-muted transition hover:bg-sidebar-hover hover:text-foreground lg:grid"
          >
            <PanelLeftClose className="h-4 w-4 rtl:rotate-180" />
          </button>
        )
      )}
    </div>
  )
}

function TreeNodeItem({
  node,
  depth,
  pathname,
  unreadCount,
  expandedIds,
  forceExpandIds,
  pinnedRoutes,
  onToggleExpand,
  onTogglePin,
  onNavigate,
}: {
  node: NavNode
  depth: number
  pathname: string
  unreadCount: number
  expandedIds: string[]
  forceExpandIds: string[]
  pinnedRoutes: string[]
  onToggleExpand: (id: string) => void
  onTogglePin: (to: string) => void
  onNavigate?: () => void
}) {
  const { t, tNav } = useNavTranslator()
  const Icon = node.icon
  const hasChildren = Boolean(node.children && node.children.length > 0)
  const isExpanded = expandedIds.includes(node.id) || forceExpandIds.includes(node.id)
  const isActive = node.to ? isRouteActive(pathname, node.to, node.exact) : false
  const isPinned = node.to ? pinnedRoutes.includes(node.to) : false

  const hasActiveDescendant = useMemo(() => {
    if (!hasChildren || !node.children) return false
    const check = (list: NavNode[]): boolean =>
      list.some(
        (item) =>
          (item.to && isRouteActive(pathname, item.to, item.exact)) ||
          (item.children ? check(item.children) : false),
      )
    return check(node.children)
  }, [hasChildren, node.children, pathname])

  if (hasChildren) {
    // Level 1 Top-Level Group
    if (depth === 0) {
      return (
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => onToggleExpand(node.id)}
            aria-expanded={isExpanded}
            className={cn(
              'group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-start text-xs font-semibold uppercase tracking-wider transition-colors',
              hasActiveDescendant
                ? 'text-ink-deep dark:text-foreground'
                : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-foreground',
            )}
          >
            <span
              className={cn(
                'grid h-6 w-6 shrink-0 place-items-center rounded-lg transition-colors',
                node.accent ? ACCENT_BADGE_CLASSES[node.accent] : 'bg-surface-subtle text-sidebar-muted',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0 flex-1 truncate">{tNav(node.labelKey)}</span>
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 shrink-0 text-sidebar-muted transition-transform duration-200',
                !isExpanded && '-rotate-90 rtl:rotate-90',
              )}
            />
          </button>

          <AnimatePresence initial={false}>
            {isExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <div className="ms-4 space-y-0.5 border-s border-sidebar-border py-1 ps-2.5">
                  {node.children!.map((child) => (
                    <TreeNodeItem
                      key={child.id}
                      node={child}
                      depth={depth + 1}
                      pathname={pathname}
                      unreadCount={unreadCount}
                      expandedIds={expandedIds}
                      forceExpandIds={forceExpandIds}
                      pinnedRoutes={pinnedRoutes}
                      onToggleExpand={onToggleExpand}
                      onTogglePin={onTogglePin}
                      onNavigate={onNavigate}
                    />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )
    }

    // Level 2 Nested Dropdown Sub-Group
    return (
      <div className="space-y-0.5">
        <button
          type="button"
          onClick={() => onToggleExpand(node.id)}
          aria-expanded={isExpanded}
          className={cn(
            'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-[13px] font-medium transition-colors',
            hasActiveDescendant
              ? 'bg-sidebar-hover/80 text-ink-deep dark:text-foreground'
              : 'text-sidebar-foreground/85 hover:bg-sidebar-hover hover:text-foreground',
          )}
        >
          <Icon className={cn('h-4 w-4 shrink-0', hasActiveDescendant ? 'text-cobalt' : 'text-sidebar-muted')} />
          <span className="min-w-0 flex-1 truncate">{tNav(node.labelKey)}</span>
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 shrink-0 text-sidebar-muted transition-transform duration-200',
              !isExpanded && '-rotate-90 rtl:rotate-90',
            )}
          />
        </button>

        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="ms-3.5 space-y-0.5 border-s border-dashed border-sidebar-border py-0.5 ps-2.5">
                {node.children!.map((child) => (
                  <TreeNodeItem
                    key={child.id}
                    node={child}
                    depth={depth + 1}
                    pathname={pathname}
                    unreadCount={unreadCount}
                    expandedIds={expandedIds}
                    forceExpandIds={forceExpandIds}
                    pinnedRoutes={pinnedRoutes}
                    onToggleExpand={onToggleExpand}
                    onTogglePin={onTogglePin}
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    )
  }

  // Leaf Navigation Link
  if (!node.to) return null
  return (
    <div className="group relative flex items-center">
      <Link
        to={node.to}
        onClick={onNavigate}
        className={cn(
          'relative flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors',
          isActive
            ? 'bg-sidebar-active-bg font-semibold text-sidebar-active-fg'
            : 'text-sidebar-foreground/80 hover:bg-sidebar-hover hover:text-foreground',
        )}
      >
        {isActive && (
          <span
            className="absolute inset-y-1.5 start-0 w-[3px] rounded-full bg-sidebar-indicator"
            aria-hidden="true"
          />
        )}
        <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-cobalt' : 'text-sidebar-muted')} />
        <span className="truncate">{tNav(node.labelKey)}</span>
        {node.showUnreadBadge && unreadCount > 0 && (
          <span className="ms-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ember px-1.5 text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Link>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          onTogglePin(node.to!)
        }}
        aria-label={isPinned ? t('ui.unpinItem') : t('ui.pinItem')}
        title={isPinned ? t('ui.unpinItem') : t('ui.pinItem')}
        className={cn(
          'grid h-6 w-6 shrink-0 place-items-center rounded-md transition-opacity',
          isPinned
            ? 'text-canary-deep opacity-100'
            : 'text-sidebar-muted opacity-0 hover:bg-sidebar-hover hover:text-foreground group-hover:opacity-100',
        )}
      >
        <Star className={cn('h-3 w-3', isPinned && 'fill-canary text-canary-deep')} />
      </button>
    </div>
  )
}

function FlyoutGroupContent({
  node,
  pathname,
  unreadCount,
  pinnedRoutes,
  onTogglePin,
  onClose,
}: {
  node: NavNode
  pathname: string
  unreadCount: number
  pinnedRoutes: string[]
  onTogglePin: (to: string) => void
  onClose: () => void
}) {
  const { t, tNav } = useNavTranslator()

  const renderNodes = (list: NavNode[], nested = false) => (
    <div className={cn('space-y-0.5', nested && 'ms-2.5 border-s border-border ps-2')}>
      {list.map((item) => {
        const Icon = item.icon
        if (item.children && item.children.length > 0) {
          return (
            <div key={item.id} className="pt-1.5 first:pt-0">
              <div className="mb-1 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Icon className="h-3 w-3" />
                <span className="truncate">{tNav(item.labelKey)}</span>
              </div>
              {renderNodes(item.children, true)}
            </div>
          )
        }
        if (!item.to) return null
        const active = isRouteActive(pathname, item.to, item.exact)
        const pinned = pinnedRoutes.includes(item.to)
        return (
          <div key={item.id} className="group flex items-center gap-1">
            <Link
              to={item.to}
              onClick={onClose}
              className={cn(
                'relative flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors',
                active
                  ? 'bg-sidebar-active-bg font-semibold text-sidebar-active-fg'
                  : 'text-foreground/85 hover:bg-surface-hover hover:text-foreground',
              )}
            >
              {active && (
                <span
                  className="absolute inset-y-1.5 start-0 w-[3px] rounded-full bg-sidebar-indicator"
                  aria-hidden="true"
                />
              )}
              <Icon className={cn('h-3.5 w-3.5 shrink-0', active ? 'text-cobalt' : 'text-muted-foreground')} />
              <span className="truncate">{tNav(item.labelKey)}</span>
              {item.showUnreadBadge && unreadCount > 0 && (
                <span className="ms-auto inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-ember px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => onTogglePin(item.to!)}
              title={pinned ? t('ui.unpinItem') : t('ui.pinItem')}
              className={cn(
                'grid h-6 w-6 shrink-0 place-items-center rounded-md transition',
                pinned
                  ? 'text-canary-deep'
                  : 'text-muted-foreground opacity-0 hover:bg-surface-hover group-hover:opacity-100',
              )}
            >
              <Star className={cn('h-3 w-3', pinned && 'fill-canary text-canary-deep')} />
            </button>
          </div>
        )
      })}
    </div>
  )

  return (
    <div>
      <div className="mb-2 flex items-center gap-2 border-b border-border pb-2">
        <span
          className={cn(
            'grid h-6 w-6 place-items-center rounded-lg',
            node.accent ? ACCENT_BADGE_CLASSES[node.accent] : 'bg-surface-subtle text-foreground',
          )}
        >
          <node.icon className="h-3.5 w-3.5" />
        </span>
        <span className="font-display text-sm font-semibold text-foreground">{tNav(node.labelKey)}</span>
      </div>
      <div className="scrollbar-thin max-h-[65vh] overflow-y-auto pe-0.5">
        {node.children ? renderNodes(node.children) : null}
      </div>
    </div>
  )
}

function CollapsedRailItem({
  node,
  pathname,
  unreadCount,
  isRtl,
  pinnedRoutes,
  onTogglePin,
}: {
  node: NavNode
  pathname: string
  unreadCount: number
  isRtl: boolean
  pinnedRoutes: string[]
  onTogglePin: (to: string) => void
}) {
  const { tNav } = useNavTranslator()
  const [open, setOpen] = useState(false)
  const Icon = node.icon

  const hasActiveDescendant = useMemo(() => {
    if (!node.children) return false
    const check = (list: NavNode[]): boolean =>
      list.some(
        (item) =>
          (item.to && isRouteActive(pathname, item.to, item.exact)) ||
          (item.children ? check(item.children) : false),
      )
    return check(node.children)
  }, [node.children, pathname])

  const hasUnread = useMemo(() => {
    if (unreadCount <= 0 || !node.children) return false
    const check = (list: NavNode[]): boolean =>
      list.some((item) => Boolean(item.showUnreadBadge) || (item.children ? check(item.children) : false))
    return check(node.children)
  }, [node.children, unreadCount])

  if (node.children && node.children.length > 0) {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <Tooltip delayDuration={180}>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={tNav(node.labelKey)}
                className={cn(
                  'relative mx-auto grid h-10 w-10 place-items-center rounded-xl transition-colors',
                  hasActiveDescendant || open
                    ? 'bg-sidebar-active-bg text-cobalt shadow-mistral-xs'
                    : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-foreground',
                )}
              >
                {hasActiveDescendant && (
                  <span
                    className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-sidebar-indicator"
                    aria-hidden="true"
                  />
                )}
                <Icon className="h-[18px] w-[18px]" />
                {hasUnread && (
                  <span className="absolute end-1.5 top-1.5 h-2 w-2 rounded-full bg-ember ring-2 ring-sidebar" />
                )}
              </button>
            </PopoverTrigger>
          </TooltipTrigger>
          {!open && (
            <TooltipContent side={isRtl ? 'left' : 'right'}>{tNav(node.labelKey)}</TooltipContent>
          )}
        </Tooltip>

        <PopoverContent
          side={isRtl ? 'left' : 'right'}
          align="start"
          sideOffset={12}
          className="w-64 p-3"
        >
          <FlyoutGroupContent
            node={node}
            pathname={pathname}
            unreadCount={unreadCount}
            pinnedRoutes={pinnedRoutes}
            onTogglePin={onTogglePin}
            onClose={() => setOpen(false)}
          />
        </PopoverContent>
      </Popover>
    )
  }

  if (!node.to) return null
  const active = isRouteActive(pathname, node.to, node.exact)
  return (
    <Tooltip delayDuration={150}>
      <TooltipTrigger asChild>
        <Link
          to={node.to}
          aria-label={tNav(node.labelKey)}
          className={cn(
            'relative mx-auto grid h-10 w-10 place-items-center rounded-xl transition-colors',
            active
              ? 'bg-sidebar-active-bg text-cobalt'
              : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-foreground',
          )}
        >
          {active && (
            <span
              className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-sidebar-indicator"
              aria-hidden="true"
            />
          )}
          <Icon className="h-[18px] w-[18px]" />
        </Link>
      </TooltipTrigger>
      <TooltipContent side={isRtl ? 'left' : 'right'}>{tNav(node.labelKey)}</TooltipContent>
    </Tooltip>
  )
}

export function AdminSidebar({
  navTree,
  unreadCount,
  mobileOpen,
  onCloseMobile,
  userEmail,
}: AdminSidebarProps) {
  const { t, tNav } = useNavTranslator()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const locale = useAdminUiStore((s) => s.locale)
  const isRtl = locale === 'AR'
  const collapsed = useAdminUiStore((s) => s.sidebarCollapsed)
  const toggleCollapsed = useAdminUiStore((s) => s.toggleSidebarCollapsed)
  const expandedIds = useAdminUiStore((s) => s.expandedMenuIds)
  const toggleMenuId = useAdminUiStore((s) => s.toggleMenuId)
  const ensureMenuIdsExpanded = useAdminUiStore((s) => s.ensureMenuIdsExpanded)
  const pinnedRoutes = useAdminUiStore((s) => s.pinnedRoutes)
  const togglePinnedRoute = useAdminUiStore((s) => s.togglePinnedRoute)

  const [menuQuery, setMenuQuery] = useState('')

  // Auto-expand active route's ancestor dropdowns
  useEffect(() => {
    const { ancestorIds } = findActiveTrail(navTree, pathname)
    if (ancestorIds.length > 0) {
      ensureMenuIdsExpanded(ancestorIds)
    }
  }, [navTree, pathname, ensureMenuIdsExpanded])

  const allLinks = useMemo(() => flattenNavLinks(navTree), [navTree])
  const pinnedLinks = useMemo(
    () =>
      pinnedRoutes
        .map((route) => allLinks.find((l) => l.to === route))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [pinnedRoutes, allLinks],
  )

  const { filtered, expandIds: searchExpandIds } = useMemo(
    () => filterNavByQuery(navTree, menuQuery, tNav),
    [navTree, menuQuery, tNav],
  )

  const expandedBody = (onNavigate?: () => void) => (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Live filter search */}
      <div className="px-3 pt-3">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute start-2.5 h-3.5 w-3.5 text-sidebar-muted" />
          <input
            type="text"
            value={menuQuery}
            onChange={(e) => setMenuQuery(e.target.value)}
            placeholder={t('ui.searchMenu', 'Filter menu…')}
            className="h-9 w-full rounded-lg border border-sidebar-border bg-surface-subtle/70 pe-7 ps-8 text-xs text-foreground placeholder:text-ink-subtle transition focus:border-cobalt focus:bg-surface focus:outline-none focus:ring-2 focus:ring-cobalt/20"
          />
          {menuQuery && (
            <button
              type="button"
              onClick={() => setMenuQuery('')}
              aria-label="Clear filter"
              className="absolute end-2 grid h-5 w-5 place-items-center rounded text-sidebar-muted hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable tree */}
      <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3">
        {/* Pinned / Favorites */}
        {!menuQuery && pinnedLinks.length > 0 && (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted">
              <Star className="h-3 w-3 fill-canary text-canary-deep" />
              <span>{t('pinned', { ns: 'nav' })}</span>
            </div>
            <div className="space-y-0.5">
              {pinnedLinks.map((link) => {
                const Icon = link.icon
                const active = isRouteActive(pathname, link.to, link.exact)
                return (
                  <div key={`pin-${link.to}`} className="group flex items-center">
                    <Link
                      to={link.to}
                      onClick={onNavigate}
                      className={cn(
                        'relative flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors',
                        active
                          ? 'bg-canary-soft font-semibold text-ink-deep dark:bg-canary/15 dark:text-canary'
                          : 'text-sidebar-foreground/85 hover:bg-sidebar-hover hover:text-foreground',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                      <span className="truncate">{tNav(link.labelKey)}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => togglePinnedRoute(link.to)}
                      title={t('ui.unpinItem')}
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-canary-deep opacity-0 transition group-hover:opacity-100 hover:bg-sidebar-hover"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )
              })}
            </div>
            <div className="mx-1 h-px bg-sidebar-border" />
          </div>
        )}

        {/* Multilevel Modules */}
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-xs text-sidebar-muted">
            {t('ui.noMenuMatches', 'No matching menu items')}
          </div>
        ) : (
          <nav aria-label="Admin navigation" className="space-y-3">
            {filtered.map((node) => (
              <TreeNodeItem
                key={node.id}
                node={node}
                depth={0}
                pathname={pathname}
                unreadCount={unreadCount}
                expandedIds={expandedIds}
                forceExpandIds={searchExpandIds}
                pinnedRoutes={pinnedRoutes}
                onToggleExpand={toggleMenuId}
                onTogglePin={togglePinnedRoute}
                onNavigate={onNavigate}
              />
            ))}
          </nav>
        )}
      </div>

      {/* Footer status strip */}
      <div className="shrink-0 border-t border-sidebar-border p-3">
        <div className="flex items-center gap-2.5 rounded-xl bg-surface-subtle/70 px-3 py-2">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-cobalt text-[11px] font-bold text-white">
            {userEmail.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium text-foreground">{userEmail}</div>
            <div className="truncate text-[10px] text-sidebar-muted">
              {t('app.admin')} • {locale}
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop persistent sidebar (272px expanded ↔ 68px icon rail) */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 68 : 272 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="sticky top-0 z-20 hidden h-screen shrink-0 flex-col border-e border-sidebar-border bg-sidebar lg:flex"
      >
        <SidebarBrand collapsed={collapsed} onToggleCollapse={toggleCollapsed} />

        {collapsed ? (
          <div className="flex min-h-0 flex-1 flex-col items-center py-3">
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={t('ui.expandSidebar', 'Expand sidebar')}
              title={t('ui.expandSidebar', 'Expand sidebar')}
              className="mb-3 grid h-9 w-9 place-items-center rounded-lg border border-sidebar-border text-sidebar-muted transition hover:bg-sidebar-hover hover:text-foreground"
            >
              <PanelLeftOpen className="h-4 w-4 rtl:rotate-180" />
            </button>

            <div className="scrollbar-thin flex min-h-0 w-full flex-1 flex-col items-center gap-1.5 overflow-y-auto px-2">
              {navTree.map((node) => (
                <CollapsedRailItem
                  key={node.id}
                  node={node}
                  pathname={pathname}
                  unreadCount={unreadCount}
                  isRtl={isRtl}
                  pinnedRoutes={pinnedRoutes}
                  onTogglePin={togglePinnedRoute}
                />
              ))}
            </div>
          </div>
        ) : (
          expandedBody()
        )}
      </motion.aside>

      {/* Mobile & Tablet slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-ink-deep/45 backdrop-blur-[2px]"
              onClick={onCloseMobile}
            />
            <motion.aside
              initial={{ x: isRtl ? '100%' : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: isRtl ? '100%' : '-100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex h-full w-[288px] max-w-[85vw] flex-col border-e border-sidebar-border bg-sidebar shadow-mistral-flyout"
            >
              <SidebarBrand collapsed={false} isMobile onCloseMobile={onCloseMobile} />
              {expandedBody(onCloseMobile)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
