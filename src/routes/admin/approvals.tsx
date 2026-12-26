import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { queryKeys } from '@/core/query/query-keys'
import { listApprovalsFn, reviewApprovalFn } from '@/modules/employees/interface/server-fns'

export const Route = createFileRoute('/admin/approvals')({
  component: ApprovalsPage,
})

function ApprovalsPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: queryKeys.approvals(adminUser.activeCompanyId), queryFn: () => listApprovalsFn({ data: {} }) })

  const decide = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await reviewApprovalFn({ data: { id, decision } })
      await queryClient.invalidateQueries({ queryKey: ['approvals'] })
      toast.success(`Request ${decision.toLowerCase()}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Workflow Approvals" subtitle="Review pending employee creation, transfer, termination, and role assignment requests." />
      {query.data?.length ? (
        <div className="rounded-xl border border-emerald-900/10 bg-white">
          <Table>
            <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Requested By</TableHead><TableHead>Date</TableHead><TableHead>Status</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {query.data.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs font-semibold">{r.requestType}</TableCell>
                  <TableCell className="text-xs">{r.requestedBy.email}</TableCell>
                  <TableCell className="text-xs">{new Date(r.createdAt).toLocaleString()}</TableCell>
                  <TableCell><StatusBadge status={r.status} /></TableCell>
                  <TableCell>
                    {r.status === 'PENDING' && (
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => decide(r.id, 'APPROVED')}>Approve</Button>
                        <Button size="sm" variant="outline" onClick={() => decide(r.id, 'REJECTED')}>Reject</Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState title="No approval requests" description="Enable approval requirements in Company Settings to route actions here." />
      )}
    </div>
  )
}
