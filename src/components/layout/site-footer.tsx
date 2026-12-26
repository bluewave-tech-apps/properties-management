import { Link } from '@tanstack/react-router'
import { Building2, Mail, Phone } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { publicEnv } from '@/core/env'
import { formatInteger, getSiteName } from '@/core/i18n/format'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export function SiteFooter() {
  const { t } = useTranslation(['public', 'nav', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  const year = formatInteger(new Date().getFullYear(), locale).replace(/[,٬]/g, '')

  return (
    <footer className="border-t border-white/10 bg-[#050038] text-white">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div className="sm:col-span-2 lg:col-span-1">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-canary text-[#050038]">
              <Building2 className="h-5 w-5" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight">{siteName}</span>
          </div>
          <p className="max-w-xs text-sm leading-relaxed text-white/65">{t('footer.tagline')}</p>
        </div>

        <div className="text-sm">
          <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-canary">
            {t('footer.explore')}
          </div>
          <div className="flex flex-col gap-2 text-white/70">
            <Link to="/properties" className="transition hover:text-white">
              {t('properties', { ns: 'nav' })}
            </Link>
            <Link to="/services" className="transition hover:text-white">
              {t('services', { ns: 'nav' })}
            </Link>
            <Link to="/about" className="transition hover:text-white">
              {t('footer.aboutUs')}
            </Link>
            <Link to="/contact" className="transition hover:text-white">
              {t('footer.contactUs')}
            </Link>
          </div>
        </div>

        <div className="text-sm">
          <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-canary">
            {t('footer.platform')}
          </div>
          <div className="flex flex-col gap-2 text-white/70">
            <Link to="/admin" className="transition hover:text-white">
              {t('adminWorkspace', { ns: 'nav' })}
            </Link>
            <Link to="/admin-login" className="transition hover:text-white">
              {t('app.signIn', { ns: 'common' })}
            </Link>
          </div>
        </div>

        <div className="text-sm">
          <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-canary">
            {t('footer.getInTouch')}
          </div>
          <div className="space-y-2 text-white/70">
            <p className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-canary/80" />
              <span dir="ltr">{publicEnv.PUBLIC_CONTACT_EMAIL || 'hello@example.com'}</span>
            </p>
            {publicEnv.PUBLIC_CONTACT_PHONE && (
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-canary/80" />
                <span dir="ltr">{publicEnv.PUBLIC_CONTACT_PHONE}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">
        {t('app.copyright', { ns: 'common', year, siteName })}
      </div>
    </footer>
  )
}
