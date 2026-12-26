import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { updateLocalePreferenceFn } from '@/core/auth/auth-fns'
import { setI18nLanguage } from '@/core/i18n/config'
import { writeLocaleCookie } from '@/core/i18n/locale-cookie'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export function LocaleToggle({
  persistServer = false,
  className,
}: {
  persistServer?: boolean
  className?: string
}) {
  const { t } = useTranslation('common')
  const locale = useAdminUiStore((s) => s.locale)
  const setLocale = useAdminUiStore((s) => s.setLocale)

  const handleToggle = async () => {
    const next = locale === 'EN' ? 'AR' : 'EN'
    writeLocaleCookie(next)
    setLocale(next)
    setI18nLanguage(next)
    if (persistServer) {
      try {
        await updateLocalePreferenceFn({ data: { locale: next } })
      } catch {
        // client direction already updated immediately
      }
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleToggle()}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground shadow-mistral-xs transition hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt/40',
        className,
      )}
      title={t('app.language')}
      aria-label={t('app.language')}
    >
      <Languages className="h-3.5 w-3.5 text-cobalt" />
      <span>{locale === 'EN' ? 'العربية' : 'EN'}</span>
    </button>
  )
}
