import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { queryKeys } from '@/core/query/query-keys'
import { listAuditLogsFn } from '@/modules/audit/interface/server-fns'

export const Route = createFileRoute('/admin/audit-logs')({
  component: AuditLogsPage,
})

function AuditLogsPage() {
  const { adminUser } = Route.useRouteContext()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)

  const query = useQuery({
    queryKey: queryKeys.auditLogs(adminUser.activeCompanyId, { q, page }),
    queryFn: () => listAuditLogsFn({ data: { q: q || undefined, page, pageSize: 20 } }),
  })

  return (
    <div className="space-y-6">
      <PageHeader title="Audit Logs" subtitle="Immutable append-only security and business event ledger protected by PostgreSQL trigger." />
      <Input placeholder="Search action, actor email, entity, or reason…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} className="max-w-md" />
      <div className="rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader><TableRow><TableHead>Timestamp</TableHead><TableHead>Action</TableHead><TableHead>Actor</TableHead><TableHead>Entity</TableHead><TableHead>Reason</TableHead></TableRow></TableHeader>
          <TableBody>
            {query.data?.items.length ? query.data.items.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="whitespace-nowrap text-xs">{new Date(a.createdAt).toLocaleString()}</TableCell>
                <TableCell className="font-mono text-xs font-semibold text-emerald-900">{a.action}</TableCell>
                <TableCell className="text-xs">{a.actorEmail ?? 'system'}</TableCell>
                <TableCell className="text-xs">{a.entityType}{a.entityId ? ` · ${a.entityId.slice(0, 8)}` : ''}</TableCell>
                <TableCell className="text-xs">{a.reason ?? '—'}</TableCell>
              </TableRow>
            )) : <TableRow><TableCell colSpan={5} className="py-8 text-center text-xs text-emerald-900/60">No audit entries found.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      {(query.data?.totalPages ?? 1) > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-xs">Page {page} of {query.data?.totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= (query.data?.totalPages ?? 1)} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}
    </div>
  )
}
