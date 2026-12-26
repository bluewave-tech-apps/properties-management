import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSignature,
  FileWarning,
  Landmark,
  PieChart,
  Shuffle,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, formatInteger, formatPercent, getSiteName, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { getOwnersDashboardFn } from '@/modules/owners/interface/owners-fns'

export const Route = createFileRoute('/admin/owners/dashboard')({
  component: OwnersDashboardPage,
})

function OwnersDashboardPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['owners', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('dashboard.title')} | ${siteName}`)

  const q = useQuery({
    queryKey: queryKeys.ownersDashboard(adminUser.activeCompanyId),
    queryFn: () => getOwnersDashboardFn(),
  })

  if (q.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      </div>
    )
  }

  if (q.isError || !q.data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        {q.error ? translateError(q.error, t) : t('dashboard.loadError')}
      </div>
    )
  }

  const d = q.data
  const kpis = [
    { label: t('dashboard.kpis.totalOwners'), value: formatInteger(d.totalOwners, locale), icon: Users, tone: 'text-cobalt' },
    { label: t('dashboard.kpis.activeOwners'), value: formatInteger(d.activeOwners, locale), icon: UserCheck, tone: 'text-cobalt' },
    { label: t('dashboard.kpis.pendingVerification'), value: formatInteger(d.pendingVerification, locale), icon: AlertTriangle, tone: 'text-amber-700' },
    { label: t('dashboard.kpis.managedProperties'), value: formatInteger(d.managedProperties, locale), icon: Landmark, tone: 'text-sky-700' },
    { label: t('dashboard.kpis.verifiedOwnerships'), value: formatInteger(d.verifiedOwnershipTargets, locale), icon: CheckCircle2, tone: 'text-cobalt' },
    { label: t('dashboard.kpis.incompleteOwnerships'), value: formatInteger(d.incompleteOwnershipTargets, locale), icon: PieChart, tone: 'text-amber-700' },
    { label: t('dashboard.kpis.pendingTransfers'), value: formatInteger(d.pendingTransfers, locale), icon: Shuffle, tone: 'text-indigo-700' },
    {
      label: t('dashboard.kpis.activeAgreements'),
      value: t('dashboard.kpis.activeAgreementsValue', {
        active: formatInteger(d.activeAgreements, locale),
        expiring: formatInteger(d.expiringAgreements, locale),
      }),
      icon: FileSignature,
      tone: 'text-teal-700',
    },
    { label: t('dashboard.kpis.outstandingEntitlements'), value: formatInteger(d.outstandingEntitlements, locale), icon: Landmark, tone: 'text-tint-teal-ink' },
    {
      label: t('dashboard.kpis.pendingFailedPayouts'),
      value: `${formatInteger(d.pendingPayouts, locale)} / ${formatInteger(d.failedPayouts, locale)}`,
      icon: Wallet,
      tone: d.failedPayouts > 0 ? 'text-red-700' : 'text-cobalt',
    },
    { label: t('dashboard.kpis.expiringDocuments'), value: formatInteger(d.expiringDocuments, locale), icon: FileWarning, tone: d.expiringDocuments > 0 ? 'text-amber-700' : 'text-cobalt' },
    { label: t('dashboard.kpis.openDisputes'), value: formatInteger(d.openDisputes, locale), icon: AlertTriangle, tone: d.openDisputes > 0 ? 'text-red-700' : 'text-cobalt' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('dashboard.title')}
        subtitle={t('dashboard.subtitle')}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/owners/registry">{t('dashboard.registryLink')}</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/admin/owners">
                {t('dashboard.manageOwners')} <ArrowRight className="ms-1.5 h-3.5 w-3.5 rtl:rotate-180" />
              </Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon
          return (
            <Card key={k.label}>
              <CardContent className="flex items-start justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{k.label}</p>
                  <p className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">{k.value}</p>
                </div>
                <Icon className={`h-5 w-5 ${k.tone}`} />
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('dashboard.distributionTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {d.distributionByType.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('dashboard.distributionEmpty')}</p>
            ) : (
              d.distributionByType.map((row) => {
                const pct = d.totalOwners > 0 ? Math.round((row.count / d.totalOwners) * 100) : 0
                return (
                  <div key={row.type} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-foreground">
                        {t(`enums.ownerType.${row.type}`, { defaultValue: row.type })}
                      </span>
                      <span className="font-mono text-muted-foreground">
                        {formatInteger(row.count, locale)} ({formatPercent(pct, locale, 0)})
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-ink-deep/10">
                      <div style={{ width: `${pct}%` }} className="h-full rounded-full bg-cobalt" />
                    </div>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('dashboard.recentActivityTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {d.recentAudit.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('dashboard.recentActivityEmpty')}</p>
            ) : (
              d.recentAudit.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-mono font-semibold text-foreground" dir="ltr">
                      {a.action}
                    </p>
                    <p className="truncate text-muted-foreground">
                      <span dir="ltr">{a.actorEmail ?? t('dashboard.systemActor')}</span> · {a.reason ?? a.entityType}
                    </p>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-[10px]">
                    {formatDate(a.createdAt, locale)}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
