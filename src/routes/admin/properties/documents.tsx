import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import {
  listDocumentTypesFn,
  listPropertyDocumentsFn,
  reviewPropertyDocumentFn,
  verifyPropertyDocumentFn,
} from '@/modules/properties/interface/pm-docs-media-fns'

export const Route = createFileRoute('/admin/properties/documents')({
  component: DocumentsPage,
})

function DocumentsPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState('all')

  const docsQ = useQuery({
    queryKey: queryKeys.pmDocuments(adminUser.activeCompanyId, { tab }),
    queryFn: () =>
      listPropertyDocumentsFn({
        data:
          tab === 'expiring'
            ? { expiringWithinDays: 30 }
            : tab === 'verify'
              ? { verificationStatus: 'PENDING' }
              : tab === 'approve'
                ? { approvalStatus: 'PENDING_APPROVAL' }
                : {},
      }),
  })
  const typesQ = useQuery({
    queryKey: queryKeys.pmDocumentTypes(adminUser.activeCompanyId),
    queryFn: () => listDocumentTypesFn(),
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['pm', 'documents'] })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Property Documents Center"
        subtitle="Document tracking, verification queue, approval queue, expiring document alerts, and version history."
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">All Documents</TabsTrigger>
          <TabsTrigger value="verify">Verification Queue</TabsTrigger>
          <TabsTrigger value="approve">Approval Queue</TabsTrigger>
          <TabsTrigger value="expiring">Expiring (30d)</TabsTrigger>
          <TabsTrigger value="types">Document Types</TabsTrigger>
        </TabsList>

        <TabsContent value="types" className="pt-4">
          <div className="rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Category</TableHead><TableHead>Expiry Req</TableHead><TableHead>Verify Req</TableHead><TableHead>Approval Req</TableHead><TableHead>Mandatory</TableHead></TableRow></TableHeader>
              <TableBody>
                {typesQ.data?.map((dt) => (
                  <TableRow key={dt.id}>
                    <TableCell><p className="font-medium">{dt.nameEn}</p><p className="font-mono text-[11px] text-emerald-700">{dt.code}</p></TableCell>
                    <TableCell className="text-xs">{dt.categoryEn}</TableCell>
                    <TableCell className="text-xs">{dt.requiresExpiryDate ? 'Yes' : 'No'}</TableCell>
                    <TableCell className="text-xs">{dt.requiresVerification ? 'Yes' : 'No'}</TableCell>
                    <TableCell className="text-xs">{dt.requiresApproval ? 'Yes' : 'No'}</TableCell>
                    <TableCell className="text-xs">{dt.isMandatory ? 'Yes' : 'No'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {tab !== 'types' && (
          <TabsContent value={tab} className="pt-4">
            <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
              <Table>
                <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Target</TableHead><TableHead>Type</TableHead><TableHead>Ver</TableHead><TableHead>Expiry</TableHead><TableHead>Verify</TableHead><TableHead>Approval</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>
                  {(docsQ.data ?? []).length > 0 ? docsQ.data?.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell><p className="font-medium">{d.titleEn}</p><p className="text-xs text-emerald-900/55">{d.referenceNumber ?? '—'}</p></TableCell>
                      <TableCell className="text-xs">{d.targetType}: {d.property?.code ?? d.building?.code ?? d.unit?.code ?? d.agreement?.agreementNumber ?? '—'}</TableCell>
                      <TableCell className="text-xs">{d.documentType.nameEn}</TableCell>
                      <TableCell className="text-xs">v{d.currentVersionNo}</TableCell>
                      <TableCell className="text-xs">{d.expiryDate ?? '—'}</TableCell>
                      <TableCell><Badge variant="outline" className="text-[10px]">{d.verificationStatus}</Badge></TableCell>
                      <TableCell><Badge variant="outline" className="text-[10px]">{d.approvalStatus}</Badge></TableCell>
                      <TableCell className="flex gap-1">
                        {d.verificationStatus === 'PENDING' && hasClientPermission(adminUser, 'properties.document.verify') && (
                          <Button size="sm" variant="outline" onClick={async () => { await verifyPropertyDocumentFn({ data: { id: d.id, decision: 'VERIFY' } }); await refresh(); toast.success('Verified.') }}>Verify</Button>
                        )}
                        {d.approvalStatus === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'properties.document.approve') && (
                          <Button size="sm" onClick={async () => { await reviewPropertyDocumentFn({ data: { id: d.id, decision: 'APPROVE' } }); await refresh(); toast.success('Approved.') }}>Approve</Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )) : <TableRow><TableCell colSpan={8} className="h-24 text-center text-sm text-emerald-900/55">No documents in this view.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
