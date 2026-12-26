import { createFileRoute } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Card, CardContent } from '@/components/ui/card'
import { publicEnv } from '@/core/env'
import { getSiteName } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { ContactForm } from '@/modules/landing/presentation/contact-form'

export const Route = createFileRoute('/contact')({ component: ContactPage })

function ContactPage() {
  const { t } = useTranslation(['public', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(t('meta.contactTitle', { siteName }))

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-2 lg:px-8">
      <div>
        <h1 className="text-4xl font-bold text-foreground">{t('contact.title')}</h1>
        <p className="mt-4 text-muted-foreground">{t('contact.subtitle')}</p>
        <Card className="mt-8">
          <CardContent className="space-y-2 p-6 text-sm">
            <div>
              <span className="text-muted-foreground">{t('contact.emailLabel')}:</span>{' '}
              <span dir="ltr">{publicEnv.PUBLIC_CONTACT_EMAIL || 'hello@example.com'}</span>
            </div>
            <div>
              <span className="text-muted-foreground">{t('contact.phoneLabel')}:</span>{' '}
              <span dir="ltr">{publicEnv.PUBLIC_CONTACT_PHONE || '—'}</span>
            </div>
            <div>
              <span className="text-muted-foreground">{t('contact.websiteLabel')}:</span>{' '}
              <span dir="ltr">{publicEnv.PUBLIC_APP_URL}</span>
            </div>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardContent className="p-6">
          <ContactForm />
        </CardContent>
      </Card>
    </div>
  )
}
