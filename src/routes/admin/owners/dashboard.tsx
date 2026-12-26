import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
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
import { queryKeys } from '@/core/query/query-keys'
import { getOwnersDashboardFn } from '@/modules/owners/interface/owners-fns'

export const Route = createFileRoute('/admin/owners/dashboard')({
  component: OwnersDashboardPage,
})

function OwnersDashboardPage() {
  const { adminUser } = Route.useRouteContext()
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
        {q.error instanceof Error ? q.error.message : 'Failed to load owners dashboard.'}
      </div>
    )
  }

  const d = q.data
  const kpis = [
    { label: 'Total Owners', value: d.totalOwners, icon: Users, tone: 'text-cobalt' },
    { label: 'Active Owners', value: d.activeOwners, icon: UserCheck, tone: 'text-cobalt' },
    { label: 'Pending Verification', value: d.pendingVerification, icon: AlertTriangle, tone: 'text-amber-700' },
    { label: 'Managed Properties', value: d.managedProperties, icon: Landmark, tone: 'text-sky-700' },
    { label: 'Verified Ownerships', value: d.verifiedOwnershipTargets, icon: CheckCircle2, tone: 'text-cobalt' },
    { label: 'Incomplete Ownerships', value: d.incompleteOwnershipTargets, icon: PieChart, tone: 'text-amber-700' },
    { label: 'Pending Transfers', value: d.pendingTransfers, icon: Shuffle, tone: 'text-indigo-700' },
    { label: 'Active Agreements', value: `${d.activeAgreements} (${d.expiringAgreements} expiring)`, icon: FileSignature, tone: 'text-teal-700' },
    { label: 'Outstanding Entitlements', value: d.outstandingEntitlements, icon: Landmark, tone: 'text-tint-teal-ink' },
    { label: 'Pending / Failed Payouts', value: `${d.pendingPayouts} / ${d.failedPayouts}`, icon: Wallet, tone: d.failedPayouts > 0 ? 'text-red-700' : 'text-cobalt' },
    { label: 'Expiring Documents', value: d.expiringDocuments, icon: FileWarning, tone: d.expiringDocuments > 0 ? 'text-amber-700' : 'text-cobalt' },
    { label: 'Open Disputes', value: d.openDisputes, icon: AlertTriangle, tone: d.openDisputes > 0 ? 'text-red-700' : 'text-cobalt' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owners & Ownership Dashboard"
        subtitle="Real-time legal ownership completeness, agreements, financial entitlements, payouts, and document compliance."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/owners/registry">Ownership Registry</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/admin/owners">
                Manage Owners <ArrowRight className="ms-1.5 h-3.5 w-3.5" />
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
            <CardTitle className="text-base">Owners Distribution by Legal Type</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {d.distributionByType.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active owners registered yet.</p>
            ) : (
              d.distributionByType.map((row) => {
                const pct = d.totalOwners > 0 ? Math.round((row.count / d.totalOwners) * 100) : 0
                return (
                  <div key={row.type} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-foreground">{row.type}</span>
                      <span className="font-mono text-muted-foreground">
                        {row.count} ({pct}%)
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
            <CardTitle className="text-base">Recent Owners & Ownership Activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {d.recentAudit.length === 0 ? (
              <p className="text-sm text-muted-foreground">No recent audit events recorded.</p>
            ) : (
              d.recentAudit.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-mono font-semibold text-foreground">{a.action}</p>
                    <p className="truncate text-muted-foreground">
                      {a.actorEmail ?? 'System'} · {a.reason ?? a.entityType}
                    </p>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-[10px]">
                    {new Date(a.createdAt).toLocaleDateString()}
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
