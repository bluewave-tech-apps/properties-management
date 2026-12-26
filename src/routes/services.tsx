import { createFileRoute } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { getSiteName } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { ServiceCards } from '@/modules/landing/presentation/service-cards'

export const Route = createFileRoute('/services')({ component: ServicesPage })

function ServicesPage() {
  const { t } = useTranslation(['public', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(t('meta.servicesTitle', { siteName }))

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-bold text-foreground">{t('services.title')}</h1>
      <p className="mb-10 mt-3 text-muted-foreground">{t('services.subtitle')}</p>
      <ServiceCards />
    </div>
  )
}
