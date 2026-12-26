import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { queryKeys } from '@/core/query/query-keys'
import { changeUserStatusFn, getUserProfileFn } from '@/modules/identity/interface/server-fns'

export const Route = createFileRoute('/admin/users/$id')({
  component: UserDetailsPage,
})

function UserDetailsPage() {
  const { id } = Route.useParams()
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: queryKeys.user(id), queryFn: () => getUserProfileFn({ data: { id } }) })

  if (query.isLoading) return <div className="h-48 animate-pulse rounded-xl bg-surface-subtle" />
  if (!query.data) return <div className="text-sm text-red-700">User not found.</div>

  const { user, accessHistory } = query.data

  const setStatus = async (accountStatus: 'ACTIVE' | 'SUSPENDED' | 'LOCKED') => {
    const reason = window.prompt(`Reason to set account ${accountStatus}:`) ?? undefined
    try {
      await changeUserStatusFn({ data: { userProfileId: user.id, accountStatus, reason } })
      await queryClient.invalidateQueries({ queryKey: queryKeys.user(id) })
      toast.success(`Account status updated to ${accountStatus}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={user.displayName}
        subtitle={`${user.email} · MFA: ${user.mfaEnabled ? 'Enabled' : 'Off'} · Verified: ${user.isVerified ? 'Yes' : 'No'}`}
        actions={
          <>
            <StatusBadge status={user.accountStatus} />
            {user.accountStatus === 'ACTIVE' ? (
              <Button size="sm" variant="destructive" onClick={() => setStatus('SUSPENDED')}>Suspend</Button>
            ) : (
              <Button size="sm" onClick={() => setStatus('ACTIVE')}>Activate</Button>
            )}
            <Button size="sm" variant="outline" asChild><Link to="/admin/users">Back</Link></Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Role Assignments</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {user.roleAssignments.length ? user.roleAssignments.map((ra) => (
              <div key={ra.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                <div><p className="font-medium">{ra.role.nameEn}</p><p className="text-xs text-muted-foreground">{ra.company?.legalNameEn ?? 'Platform'}</p></div>
                <StatusBadge status={ra.status} />
              </div>
            )) : <p className="text-xs text-muted-foreground">No roles assigned.</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Linked Employee Profiles</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {user.employeeLinks.length ? user.employeeLinks.map((l) => (
              <div key={l.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                <div>
                  <Link to="/admin/employees/$id" params={{ id: l.employee.id }} className="font-medium text-cobalt hover:underline">
                    {l.employee.fullNameEn} ({l.employee.employeeNumber})
                  </Link>
                  <p className="text-xs text-muted-foreground">{l.company.legalNameEn}</p>
                </div>
                <StatusBadge status={l.isActive ? 'ACTIVE' : 'ENDED'} />
              </div>
            )) : <p className="text-xs text-muted-foreground">Not linked to any employee.</p>}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Access & Activity History</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Action</TableHead><TableHead>Entity</TableHead><TableHead>When</TableHead></TableRow></TableHeader>
            <TableBody>
              {accessHistory.length ? accessHistory.map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="font-mono text-xs">{h.action}</TableCell>
                  <TableCell className="text-xs">{h.entityType}</TableCell>
                  <TableCell className="text-xs">{new Date(h.createdAt).toLocaleString()}</TableCell>
                </TableRow>
              )) : <TableRow><TableCell colSpan={3} className="py-6 text-center text-xs text-muted-foreground">No activity recorded.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
