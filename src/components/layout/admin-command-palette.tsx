import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import {
  CornerDownLeft,
  Languages,
  Moon,
  Plus,
  Search,
  Star,
  Sun,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { setI18nLanguage } from '@/core/i18n/config'
import { writeLocaleCookie } from '@/core/i18n/locale-cookie'
import { cn } from '@/lib/utils'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { flattenNavLinks } from './admin-nav-config'
import type { NavNode } from './admin-nav-config'

interface CommandAction {
  id: string
  label: string
  subtitle: string
  icon: React.ComponentType<{ className?: string }>
  onSelect: () => void
  pinned?: boolean
  canPin?: boolean
  onTogglePin?: () => void
}

function translateNavKey(labelKey: string, tNav: (key: string) => string): string {
  const cleanKey = labelKey.startsWith('nav.') ? labelKey.slice(4) : labelKey
  return tNav(cleanKey)
}

export function AdminCommandPalette({ navTree }: { navTree: NavNode[] }) {
  const { t, i18n } = useTranslation(['common', 'nav'])
  const navigate = useNavigate()
  const open = useAdminUiStore((s) => s.commandPaletteOpen)
  const setOpen = useAdminUiStore((s) => s.setCommandPaletteOpen)
  const pinnedRoutes = useAdminUiStore((s) => s.pinnedRoutes)
  const togglePinnedRoute = useAdminUiStore((s) => s.togglePinnedRoute)
  const theme = useAdminUiStore((s) => s.theme)
  const setTheme = useAdminUiStore((s) => s.setTheme)
  const locale = useAdminUiStore((s) => s.locale)
  const setLocale = useAdminUiStore((s) => s.setLocale)

  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const tNav = (key: string) => t(key as never, { ns: 'nav', defaultValue: key })
  const tNavOther = (key: string): string => {
    const otherLang = i18n.language === 'ar' ? 'en' : 'ar'
    const fixed = i18n.getFixedT(otherLang, 'nav')
    const cleanKey = key.startsWith('nav.') ? key.slice(4) : key
    return String(fixed(cleanKey as never, { defaultValue: cleanKey }))
  }

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(!open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, setOpen])

  useEffect(() => {
    if (!open) {
      setQuery('')
      setActiveIndex(0)
    }
  }, [open])

  const allLinks = useMemo(() => flattenNavLinks(navTree), [navTree])

  const items = useMemo<CommandAction[]>(() => {
    const q = query.trim().toLowerCase()
    const navItems: CommandAction[] = allLinks
      .filter((link) => {
        if (!q) return true
        const label = translateNavKey(link.labelKey, tNav).toLowerCase()
        const otherLabel = tNavOther(link.labelKey).toLowerCase()
        const trail = link.trailKeys.map((k) => translateNavKey(k, tNav).toLowerCase()).join(' ')
        const kw = link.keywords?.join(' ').toLowerCase() ?? ''
        return (
          label.includes(q) ||
          otherLabel.includes(q) ||
          trail.includes(q) ||
          kw.includes(q) ||
          link.to.includes(q)
        )
      })
      .map((link) => ({
        id: link.id,
        label: translateNavKey(link.labelKey, tNav),
        subtitle: link.trailKeys
          .slice(0, -1)
          .map((k) => translateNavKey(k, tNav))
          .join(' / '),
        icon: link.icon,
        pinned: pinnedRoutes.includes(link.to),
        canPin: true,
        onTogglePin: () => togglePinnedRoute(link.to),
        onSelect: () => {
          setOpen(false)
          void navigate({ to: link.to })
        },
      }))

    const quickActions: CommandAction[] = [
      {
        id: 'action-add-property',
        label: t('addProperty', { ns: 'nav' }),
        subtitle: t('ui.quickActions'),
        icon: Plus,
        onSelect: () => {
          setOpen(false)
          void navigate({ to: '/admin/properties/new' })
        },
      },
      {
        id: 'action-toggle-theme',
        label: `${t('ui.theme')}: ${theme === 'dark' ? t('ui.themeLight') : t('ui.themeDark')}`,
        subtitle: t('ui.quickActions'),
        icon: theme === 'dark' ? Sun : Moon,
        onSelect: () => {
          setTheme(theme === 'dark' ? 'light' : 'dark')
          setOpen(false)
        },
      },
      {
        id: 'action-toggle-locale',
        label: `${t('app.language')}: ${locale === 'EN' ? 'العربية (RTL)' : 'English (LTR)'}`,
        subtitle: t('ui.quickActions'),
        icon: Languages,
        onSelect: () => {
          const next = locale === 'EN' ? 'AR' : 'EN'
          writeLocaleCookie(next)
          setLocale(next)
          setI18nLanguage(next)
          setOpen(false)
        },
      },
    ].filter((a) => !q || a.label.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q))

    return [...navItems, ...quickActions]
  }, [allLinks, query, t, i18n, pinnedRoutes, togglePinnedRoute, navigate, setOpen, theme, setTheme, locale, setLocale])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (items.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) => (prev + 1) % items.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) => (prev - 1 + items.length) % items.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      items[activeIndex]?.onSelect()
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-xl gap-0 overflow-hidden p-0 [&>button]:hidden">
        <DialogTitle className="sr-only">{t('ui.quickJump')}</DialogTitle>
        <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-cobalt" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('ui.searchPages')}
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-ink-subtle"
          />
          <kbd className="hidden rounded-md border border-border bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline">
            ESC
          </kbd>
        </div>

        <div className="scrollbar-thin max-h-[380px] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              {t('ui.noCommandResults')}
            </div>
          ) : (
            <ul className="space-y-0.5">
              {items.map((item, idx) => {
                const Icon = item.icon
                const isSelected = idx === activeIndex
                return (
                  <li key={item.id} className="group flex items-center gap-1">
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={item.onSelect}
                      className={cn(
                        'flex flex-1 items-center gap-3 rounded-lg px-3 py-2.5 text-start text-sm transition-colors',
                        isSelected
                          ? 'bg-cobalt-soft text-ink-deep dark:text-foreground'
                          : 'text-foreground hover:bg-surface-hover',
                      )}
                    >
                      <span
                        className={cn(
                          'grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border bg-surface',
                          isSelected && 'border-cobalt/30 text-cobalt',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{item.label}</div>
                        {item.subtitle && (
                          <div className="truncate text-[11px] text-muted-foreground">
                            {item.subtitle}
                          </div>
                        )}
                      </div>
                      {isSelected && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-cobalt" />}
                    </button>
                    {item.canPin && item.onTogglePin && (
                      <button
                        type="button"
                        onClick={item.onTogglePin}
                        title={item.pinned ? t('ui.unpinItem') : t('ui.pinItem')}
                        className={cn(
                          'grid h-8 w-8 shrink-0 place-items-center rounded-lg transition hover:bg-surface-hover',
                          item.pinned
                            ? 'text-canary-deep'
                            : 'text-muted-foreground opacity-40 hover:opacity-100',
                        )}
                      >
                        <Star className={cn('h-3.5 w-3.5', item.pinned && 'fill-canary text-canary-deep')} />
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-surface-subtle/60 px-4 py-2 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>↑↓ {t('ui.navigation')}</span>
            <span>↵ {t('app.open')}</span>
          </div>
          <span>{t('ui.escapeToClose')}</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
