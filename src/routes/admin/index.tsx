import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { queryKeys } from '@/core/query/query-keys'
import { getLandingStatsFn } from '@/modules/properties/interface/server-fns'
import { LandingStats } from '@/modules/landing/presentation/landing-stats'

export const Route = createFileRoute('/admin/')({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({ queryKey: queryKeys.landingStats, queryFn: () => getLandingStatsFn() }),
  component: AdminDashboard,
})

function AdminDashboard() {
  const { data } = useQuery({ queryKey: queryKeys.landingStats, queryFn: () => getLandingStatsFn() })
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-emerald-950">Dashboard</h1>
          <p className="mt-1 text-sm text-emerald-900/60">Overview of your properties and customers.</p>
        </div>
        <Button><Link to="/admin/properties/new">Add property</Link></Button>
      </div>
      {data ? <LandingStats stats={data} /> : <div className="h-24 animate-pulse rounded-xl bg-emerald-900/10" />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Manage properties</CardTitle></CardHeader>
          <CardContent>
            <p className="mb-4 text-sm text-emerald-900/60">Create, edit, and track your listings.</p>
            <Button variant="outline"><Link to="/admin/properties">Go to properties</Link></Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Manage customers</CardTitle></CardHeader>
          <CardContent>
            <p className="mb-4 text-sm text-emerald-900/60">See who you are working with.</p>
            <Button variant="outline"><Link to="/admin/customers">Go to customers</Link></Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
