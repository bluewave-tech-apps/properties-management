import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import { listBranchesFn } from '@/modules/organization/interface/server-fns'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import {
  createManagementAgreementFn,
  listManagementAgreementsFn,
  reviewAgreementFn,
  terminateAgreementFn,
} from '@/modules/properties/interface/pm-valuations-agreements-fns'

export const Route = createFileRoute('/admin/properties/agreements')({
  component: ManagementAgreementsPage,
})

function ManagementAgreementsPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    branchId: '',
    propertyId: '',
    titleEn: '',
    titleAr: '',
    isExclusive: true,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
  })

  const listQ = useQuery({ queryKey: queryKeys.pmAgreements(adminUser.activeCompanyId), queryFn: () => listManagementAgreementsFn({ data: {} }) })
  const branchesQ = useQuery({ queryKey: queryKeys.branches(adminUser.activeCompanyId), queryFn: () => listBranchesFn({ data: {} }) })
  const propsQ = useQuery({ queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, { pageSize: 100 }), queryFn: () => listPmPropertiesFn({ data: { pageSize: 100 } }) })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['pm', 'agreements'] })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createManagementAgreementFn({
        data: {
          branchId: form.branchId,
          titleEn: form.titleEn,
          titleAr: form.titleAr,
          isExclusive: form.isExclusive,
          startDate: form.startDate,
          endDate: form.endDate,
          scopes: [{ targetType: 'PROPERTY', targetId: form.propertyId }],
        },
      })
      await refresh()
      setOpen(false)
      toast.success('Management agreement created.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create agreement')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Management Agreements"
        subtitle="Manage contracts, exclusive scope conflict checks, effective-dated fee rules, approvals, and terminations."
        actions={
          hasClientPermission(adminUser, 'properties.agreement.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />New Agreement</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Create Management Agreement</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Branch *</Label>
                      <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                        <option value="">Select branch…</option>
                        {branchesQ.data?.map((b) => <option key={b.id} value={b.id}>{b.nameEn}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Scoped Property *</Label>
                      <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value })}>
                        <option value="">Select property…</option>
                        {propsQ.data?.items.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.nameEn}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1"><Label>Title (EN) *</Label><Input required value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Title (AR) *</Label><Input dir="rtl" required value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Start Date *</Label><Input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
                    <div className="space-y-1"><Label>End Date *</Label><Input type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
                  </div>
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={form.isExclusive} onChange={(e) => setForm({ ...form, isExclusive: e.target.checked })} />
                    Exclusive agreement (prevents overlapping exclusive scope conflicts)
                  </label>
                  <DialogFooter><Button type="submit">Create Agreement</Button></DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Title</TableHead><TableHead>Branch</TableHead><TableHead>Period</TableHead><TableHead>Exclusive</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {(listQ.data ?? []).length > 0 ? listQ.data?.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="font-mono text-xs">{a.agreementNumber}</TableCell>
                <TableCell className="font-medium">{a.titleEn}</TableCell>
                <TableCell className="text-xs">{a.branch.nameEn}</TableCell>
                <TableCell className="text-xs">{a.startDate} → {a.endDate}</TableCell>
                <TableCell className="text-xs">{a.isExclusive ? 'Yes' : 'No'}</TableCell>
                <TableCell><Badge variant={a.status === 'ACTIVE' ? 'default' : 'outline'}>{a.status}</Badge></TableCell>
                <TableCell className="flex gap-1">
                  {a.status === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'properties.agreement.approve') && (
                    <Button size="sm" onClick={async () => { await reviewAgreementFn({ data: { id: a.id, decision: 'APPROVE' } }); await refresh(); toast.success('Approved.') }}>Approve</Button>
                  )}
                  {a.status === 'ACTIVE' && hasClientPermission(adminUser, 'properties.agreement.terminate') && (
                    <Button size="sm" variant="destructive" onClick={async () => { await terminateAgreementFn({ data: { id: a.id, reason: 'Terminated by administrator' } }); await refresh(); toast.success('Terminated.') }}>Terminate</Button>
                  )}
                </TableCell>
              </TableRow>
            )) : <TableRow><TableCell colSpan={7} className="h-24 text-center text-sm text-emerald-900/55">No management agreements yet.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
