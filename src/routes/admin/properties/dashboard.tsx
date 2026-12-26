import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Building2, CheckCircle2, Clock, FileWarning, Home, KeyRound, Plus } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { formatDateTime, formatInteger, getSiteName, pickLocalized } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { getPmDashboardFn } from '@/modules/properties/interface/pm-properties-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/dashboard')({
  component: PropertyDashboardPage,
})

function PropertyDashboardPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('dashboard.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const dashQ = useQuery({
    queryKey: queryKeys.pmDashboard(adminUser.activeCompanyId),
    queryFn: () => getPmDashboardFn(),
  })

  if (dashQ.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-surface-subtle" />
  const d = dashQ.data
  if (!d) return <div className="text-sm text-muted-foreground">{t('dashboard.noCompany')}</div>

  const lifecycleLabels = t('enums.lifecycleStatus', { returnObjects: true }) as Record<string, string>

  const kpis = [
    {
      label: t('dashboard.kpis.totalProperties'),
      value: formatInteger(d.totalProperties, locale),
      icon: Home,
      sub: t('dashboard.kpis.totalPropertiesSub', {
        owned: formatInteger(d.companyOwned, locale),
        managed: formatInteger(d.managedOnBehalf, locale),
      }),
    },
    {
      label: t('dashboard.kpis.activeProperties'),
      value: formatInteger(d.activeProperties, locale),
      icon: CheckCircle2,
      sub: t('dashboard.kpis.activePropertiesSub', {
        pending: formatInteger(d.pendingApproval, locale),
      }),
    },
    {
      label: t('dashboard.kpis.buildings'),
      value: formatInteger(d.totalBuildings, locale),
      icon: Building2,
      sub: t('dashboard.kpis.buildingsSub'),
    },
    {
      label: t('dashboard.kpis.totalUnits'),
      value: formatInteger(d.totalUnits, locale),
      icon: KeyRound,
      sub: t('dashboard.kpis.totalUnitsSub', {
        available: formatInteger(d.availableUnits, locale),
        occupied: formatInteger(d.occupiedUnits, locale),
      }),
    },
    {
      label: t('dashboard.kpis.expiringDocs'),
      value: formatInteger(d.expiringDocuments, locale),
      icon: FileWarning,
      sub: t('dashboard.kpis.expiringDocsSub'),
    },
    {
      label: t('dashboard.kpis.pendingApprovals'),
      value: formatInteger(d.pendingApproval, locale),
      icon: Clock,
      sub: t('dashboard.kpis.pendingApprovalsSub'),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('dashboard.title')}
        subtitle={t('dashboard.subtitle')}
        actions={
          <div className="flex gap-2">
            {hasClientPermission(adminUser, 'properties.property.create') && (
              <Button asChild className="gap-1.5">
                <Link to="/admin/properties/new">
                  <Plus className="h-4 w-4" />
                  {t('dashboard.registerProperty')}
                </Link>
              </Button>
            )}
            <Button variant="outline" asChild>
              <Link to="/admin/properties/transformations">{t('dashboard.splitMerge')}</Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((k) => {
          const Icon = k.icon
          return (
            <Card key={k.label}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{k.label}</CardTitle>
                <Icon className="h-4 w-4 text-cobalt" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-foreground">{k.value}</div>
                <p className="mt-1 text-xs text-muted-foreground">{k.sub}</p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">{t('dashboard.distributionByType')}</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {d.distributionByType.length > 0 ? d.distributionByType.map((item) => (
              <div key={item.propertyTypeId} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                <span>{pickLocalized(item.nameEn, item.nameAr, locale)}</span>
                <Badge variant="outline">{formatInteger(item.count, locale)}</Badge>
              </div>
            )) : <p className="text-sm text-muted-foreground">{t('dashboard.emptyProperties')}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">{t('dashboard.distributionByStatus')}</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {d.distributionByStatus.length > 0 ? d.distributionByStatus.map((s) => (
              <div key={s.status} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                <span>{lifecycleLabels[s.status] ?? s.status}</span>
                <Badge>{formatInteger(s.count, locale)}</Badge>
              </div>
            )) : <p className="text-sm text-muted-foreground">{t('dashboard.emptyProperties')}</p>}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">{t('dashboard.recentActivity')}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {d.recentActivity.length > 0 ? d.recentActivity.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 text-xs last:border-0">
              <div>
                <span className="font-mono font-semibold text-tint-teal-ink" dir="ltr">{a.action}</span>
                <span className="mx-2 text-ink-subtle">·</span>
                <span className="text-muted-foreground">{a.entityType}</span>
                {a.reason && <span className="ms-2 text-muted-foreground">({a.reason})</span>}
              </div>
              <div className="text-muted-foreground">
                <span dir={a.actorEmail ? 'ltr' : undefined}>{a.actorEmail ?? t('enums.systemActor')}</span>
                {' · '}
                {formatDateTime(a.createdAt, locale)}
              </div>
            </div>
          )) : <p className="text-sm text-muted-foreground">{t('dashboard.emptyActivity')}</p>}
        </CardContent>
      </Card>
    </div>
  )
}
