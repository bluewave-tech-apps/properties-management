import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { queryKeys } from '@/core/query/query-keys'
import { getBranchFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/branches/$id')({
  component: BranchDetailsPage,
})

function BranchDetailsPage() {
  const { id } = Route.useParams()
  const query = useQuery({ queryKey: queryKeys.branch(id), queryFn: () => getBranchFn({ data: { id } }) })
  const b = query.data
  if (query.isLoading) return <div className="h-48 animate-pulse rounded-xl bg-surface-subtle" />
  if (!b) return <div className="text-sm text-red-700">Branch not found.</div>

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${b.nameEn} (${b.code})`}
        subtitle={`${b.nameAr} · ${b.branchType}${b.isHeadOffice ? ' · Head Office' : ''}`}
        actions={
          <>
            <StatusBadge status={b.status} />
            <Button variant="outline" size="sm" asChild><Link to="/admin/organization/branches">Back</Link></Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Branch Information</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Country / City</span><span>{b.country.nameEn} {b.city ? `/ ${b.city.nameEn}` : ''}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Address</span><span>{b.addressLine1 ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Email / Phone</span><span>{b.email ?? '—'} / {b.phone ?? '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Manager</span><span>{b.manager?.fullNameEn ?? 'Unassigned'}</span></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Departments ({b.departments.length})</CardTitle></CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {b.departments.length ? b.departments.map((d) => (
              <div key={d.id} className="flex items-center justify-between">
                <span>{d.nameEn}</span>
                <StatusBadge status={d.status} />
              </div>
            )) : <p className="text-xs text-muted-foreground">No branch-specific departments assigned.</p>}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Employee Directory ({b.primaryEmployees.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow><TableHead>#</TableHead><TableHead>Name</TableHead><TableHead>Job Title</TableHead><TableHead>Status</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {b.primaryEmployees.length ? b.primaryEmployees.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-mono text-xs">{e.employeeNumber}</TableCell>
                  <TableCell>
                    <Link to="/admin/employees/$id" params={{ id: e.id }} className="font-medium text-cobalt hover:underline">
                      {e.fullNameEn}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs">{e.jobTitleEn}</TableCell>
                  <TableCell><StatusBadge status={e.status} /></TableCell>
                </TableRow>
              )) : <TableRow><TableCell colSpan={4} className="py-8 text-center text-xs text-muted-foreground">No employees in this branch.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
