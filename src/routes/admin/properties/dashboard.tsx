import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Building2, CheckCircle2, Clock, FileWarning, Home, KeyRound, Plus } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import { getPmDashboardFn } from '@/modules/properties/interface/pm-properties-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/dashboard')({
  component: PropertyDashboardPage,
})

function PropertyDashboardPage() {
  const { adminUser } = Route.useRouteContext()
  const locale = useAdminUiStore((s) => s.locale)
  const dashQ = useQuery({
    queryKey: queryKeys.pmDashboard(adminUser.activeCompanyId),
    queryFn: () => getPmDashboardFn(),
  })

  if (dashQ.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-surface-subtle" />
  const d = dashQ.data
  if (!d) return <div className="text-sm text-muted-foreground">Select an active company to view the Property Dashboard.</div>

  const kpis = [
    { label: 'Total Properties', value: d.totalProperties, icon: Home, sub: `${d.companyOwned} owned · ${d.managedOnBehalf} managed` },
    { label: 'Active Properties', value: d.activeProperties, icon: CheckCircle2, sub: `${d.pendingApproval} pending approval` },
    { label: 'Buildings', value: d.totalBuildings, icon: Building2, sub: 'Non-archived structures' },
    { label: 'Total Units', value: d.totalUnits, icon: KeyRound, sub: `${d.availableUnits} available · ${d.occupiedUnits} occupied` },
    { label: 'Expiring Docs', value: d.expiringDocuments, icon: FileWarning, sub: 'Within warning window' },
    { label: 'Pending Approvals', value: d.pendingApproval, icon: Clock, sub: 'Awaiting review' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Property Management Dashboard"
        subtitle="Portfolio KPIs, lifecycle distribution, expiring documents, and recent activity."
        actions={
          <div className="flex gap-2">
            {hasClientPermission(adminUser, 'properties.property.create') && (
              <Button asChild className="gap-1.5"><Link to="/admin/properties/new"><Plus className="h-4 w-4" />Register Property</Link></Button>
            )}
            <Button variant="outline" asChild><Link to="/admin/properties/transformations">Split / Merge</Link></Button>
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
          <CardHeader><CardTitle className="text-base">Distribution by Property Type</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {d.distributionByType.length > 0 ? d.distributionByType.map((t) => (
              <div key={t.propertyTypeId} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                <span>{locale === 'AR' ? t.nameAr : t.nameEn}</span>
                <Badge variant="outline">{t.count}</Badge>
              </div>
            )) : <p className="text-sm text-muted-foreground">No properties registered yet.</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Distribution by Lifecycle Status</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {d.distributionByStatus.length > 0 ? d.distributionByStatus.map((s) => (
              <div key={s.status} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                <span>{s.status}</span>
                <Badge>{s.count}</Badge>
              </div>
            )) : <p className="text-sm text-muted-foreground">No properties registered yet.</p>}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Recent Property Activity</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {d.recentActivity.length > 0 ? d.recentActivity.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 text-xs last:border-0">
              <div>
                <span className="font-mono font-semibold text-tint-teal-ink">{a.action}</span>
                <span className="mx-2 text-ink-subtle">·</span>
                <span className="text-muted-foreground">{a.entityType}</span>
                {a.reason && <span className="ms-2 text-muted-foreground">({a.reason})</span>}
              </div>
              <div className="text-muted-foreground">
                {a.actorEmail ?? 'system'} · {new Date(a.createdAt).toLocaleString()}
              </div>
            </div>
          )) : <p className="text-sm text-muted-foreground">No recent activity.</p>}
        </CardContent>
      </Card>
    </div>
  )
}
