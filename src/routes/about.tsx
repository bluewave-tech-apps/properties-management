import { createFileRoute } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { getSiteName } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { SERVICES } from '@/modules/landing/domain/services'

export const Route = createFileRoute('/about')({ component: AboutPage })

function AboutPage() {
  const { t } = useTranslation(['public', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(t('meta.aboutTitle', { siteName }))

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-bold text-foreground">{t('about.heading')}</h1>
      <p className="mt-6 text-lg leading-relaxed text-muted-foreground">{t('about.body')}</p>
      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        {SERVICES.map((s) => (
          <div key={s.slug} className="rounded-xl border border-border bg-surface p-5">
            <div className="font-semibold text-foreground">
              {t(`services.items.${s.slug}.title` as never, { defaultValue: s.title })}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {t(`services.items.${s.slug}.description` as never, {
                defaultValue: s.description,
              })}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
