import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from './dropdown-menu'
import { cn } from '@/lib/utils'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import type { ThemeMode } from '@/modules/admin/presentation/store/use-admin-ui-store'

export function ThemeToggle({ className }: { className?: string }) {
  const { t } = useTranslation('common')
  const theme = useAdminUiStore((s) => s.theme)
  const setTheme = useAdminUiStore((s) => s.setTheme)

  const Icon = theme === 'dark' ? Moon : theme === 'system' ? Monitor : Sun

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground shadow-mistral-xs transition hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt/40',
            className,
          )}
          aria-label={t('ui.toggleTheme', 'Toggle theme')}
          title={t('ui.theme', 'Theme')}
        >
          <Icon className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36">
        <DropdownMenuRadioGroup value={theme} onValueChange={(v) => setTheme(v as ThemeMode)}>
          <DropdownMenuRadioItem value="light" className="gap-2">
            <Sun className="h-3.5 w-3.5 text-amber-500" />
            {t('ui.themeLight', 'Light')}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark" className="gap-2">
            <Moon className="h-3.5 w-3.5 text-cobalt" />
            {t('ui.themeDark', 'Dark')}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system" className="gap-2">
            <Monitor className="h-3.5 w-3.5 text-muted-foreground" />
            {t('ui.themeSystem', 'System')}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
