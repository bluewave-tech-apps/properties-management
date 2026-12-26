import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Home,
  Plus,
  Search,
  UserCheck,
  Users,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { getSiteName } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { getLandingStatsFn } from '@/modules/properties/interface/server-fns'
import { LandingStats } from '@/modules/landing/presentation/landing-stats'

export const Route = createFileRoute('/admin/')({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({
      queryKey: queryKeys.landingStats,
      queryFn: () => getLandingStatsFn(),
    }),
  component: AdminDashboard,
})

function AdminDashboard() {
  const { t } = useTranslation(['admin', 'common'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('dashboard.title')} — ${siteName}`)

  const { data } = useQuery({ queryKey: queryKeys.landingStats, queryFn: () => getLandingStatsFn() })
  const setCommandPaletteOpen = useAdminUiStore((s) => s.setCommandPaletteOpen)

  const shortcuts = [
    {
      to: '/admin/properties',
      title: t('dashboard.shortcuts.properties.title'),
      desc: t('dashboard.shortcuts.properties.desc'),
      action: t('dashboard.shortcuts.properties.action'),
      Icon: Home,
      iconBg: 'bg-cobalt-soft text-cobalt',
    },
    {
      to: '/admin/customers',
      title: t('dashboard.shortcuts.customers.title'),
      desc: t('dashboard.shortcuts.customers.desc'),
      action: t('dashboard.shortcuts.customers.action'),
      Icon: Users,
      iconBg: 'bg-canary-soft text-tint-butter-ink dark:text-canary',
    },
    {
      to: '/admin/owners',
      title: t('dashboard.shortcuts.owners.title'),
      desc: t('dashboard.shortcuts.owners.desc'),
      action: t('dashboard.shortcuts.owners.action'),
      Icon: UserCheck,
      iconBg: 'bg-tint-teal text-tint-teal-ink',
    },
    {
      to: '/admin/organization',
      title: t('dashboard.shortcuts.organization.title'),
      desc: t('dashboard.shortcuts.organization.desc'),
      action: t('dashboard.shortcuts.organization.action'),
      Icon: Building2,
      iconBg: 'bg-tint-rose text-tint-rose-ink',
    },
    {
      to: '/admin/approvals',
      title: t('dashboard.shortcuts.approvals.title'),
      desc: t('dashboard.shortcuts.approvals.desc'),
      action: t('dashboard.shortcuts.approvals.action'),
      Icon: ClipboardCheck,
      iconBg: 'bg-ember-soft text-ember-ink',
    },
  ] as const

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={t('dashboard.eyebrow')}
        title={t('dashboard.title')}
        subtitle={t('dashboard.subtitle')}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCommandPaletteOpen(true)}
              className="hidden sm:inline-flex"
            >
              <Search className="h-4 w-4 text-cobalt" /> {t('dashboard.quickJump')}
            </Button>
            <Button asChild>
              <Link to="/admin/properties/new">
                <Plus className="h-4 w-4" /> {t('dashboard.addProperty')}
              </Link>
            </Button>
          </>
        }
      />

      {data ? (
        <LandingStats stats={data} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-surface-subtle" />
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {shortcuts.map(({ to, title, desc, action, Icon, iconBg }) => (
          <Card
            key={to}
            className="group flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-cobalt/35 hover:shadow-mistral-md"
          >
            <CardHeader className="pb-3">
              <span className={`mb-3 grid h-10 w-10 place-items-center rounded-xl ${iconBg}`}>
                <Icon className="h-5 w-5" />
              </span>
              <CardTitle className="text-base">{title}</CardTitle>
              <CardDescription>{desc}</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <Button asChild variant="outline" size="sm" className="group-hover:border-cobalt/40">
                <Link to={to}>
                  {action} <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
