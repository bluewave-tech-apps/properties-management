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
import { getLookupsFn } from '@/modules/organization/interface/server-fns'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { createValuationFn, listValuationsFn, reviewValuationFn } from '@/modules/properties/interface/pm-valuations-agreements-fns'

export const Route = createFileRoute('/admin/properties/valuations')({
  component: ValuationsPage,
})

function ValuationsPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    propertyId: '',
    valuationAmount: '',
    currencyId: '',
    valuationDate: new Date().toISOString().slice(0, 10),
    method: 'MARKET_VALUE' as 'MARKET_VALUE' | 'COMPARATIVE_MARKET_ANALYSIS' | 'INCOME_BASED' | 'COST_BASED' | 'MANUAL',
    purpose: 'INTERNAL_REVIEW' as 'PURCHASE' | 'SALE' | 'RENTAL' | 'INSURANCE' | 'FINANCING' | 'TAX' | 'INTERNAL_REVIEW' | 'OTHER',
    appraiserName: '',
  })

  const valQ = useQuery({ queryKey: queryKeys.pmValuations(adminUser.activeCompanyId), queryFn: () => listValuationsFn({ data: {} }) })
  const propsQ = useQuery({ queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, { pageSize: 100 }), queryFn: () => listPmPropertiesFn({ data: { pageSize: 100 } }) })
  const lookupsQ = useQuery({ queryKey: queryKeys.lookups, queryFn: () => getLookupsFn() })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createValuationFn({
        data: {
          targetType: 'PROPERTY',
          targetId: form.propertyId,
          valuationAmount: Number(form.valuationAmount),
          currencyId: form.currencyId,
          valuationDate: form.valuationDate,
          method: form.method,
          purpose: form.purpose,
          appraiserName: form.appraiserName || undefined,
        },
      })
      await queryClient.invalidateQueries({ queryKey: ['pm', 'valuations'] })
      setOpen(false)
      toast.success('Valuation recorded.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create valuation')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Property Valuations"
        subtitle="Approved valuations are immutable at database trigger level with creator != approver Separation of Duties."
        actions={
          hasClientPermission(adminUser, 'properties.valuation.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />New Valuation</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Record Property Valuation</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Property *</Label>
                    <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value })}>
                      <option value="">Select property…</option>
                      {propsQ.data?.items.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.nameEn}</option>)}
                    </select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label>Amount *</Label><Input type="number" step="0.01" min="0.01" required value={form.valuationAmount} onChange={(e) => setForm({ ...form, valuationAmount: e.target.value })} /></div>
                    <div className="space-y-1">
                      <Label>Currency *</Label>
                      <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.currencyId} onChange={(e) => setForm({ ...form, currencyId: e.target.value })}>
                        <option value="">Select…</option>
                        {lookupsQ.data?.currencies.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1"><Label>Date *</Label><Input type="date" required value={form.valuationDate} onChange={(e) => setForm({ ...form, valuationDate: e.target.value })} /></div>
                    <div className="space-y-1">
                      <Label>Method</Label>
                      <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as typeof form.method })}>
                        {['MARKET_VALUE', 'COMPARATIVE_MARKET_ANALYSIS', 'INCOME_BASED', 'COST_BASED', 'MANUAL'].map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1 sm:col-span-2"><Label>Appraiser Name</Label><Input value={form.appraiserName} onChange={(e) => setForm({ ...form, appraiserName: e.target.value })} /></div>
                  </div>
                  <DialogFooter><Button type="submit">Submit Valuation</Button></DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Target</TableHead><TableHead>Amount</TableHead><TableHead>Method</TableHead><TableHead>Creator</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {(valQ.data ?? []).length > 0 ? valQ.data?.map((v) => (
              <TableRow key={v.id}>
                <TableCell className="text-xs">{v.valuationDate}</TableCell>
                <TableCell className="text-xs">{v.targetType}: {v.property?.code ?? v.unit?.code}</TableCell>
                <TableCell className="font-medium">{v.valuationAmount.toLocaleString()} {v.currency.code}</TableCell>
                <TableCell className="text-xs">{v.method}</TableCell>
                <TableCell className="text-xs">{v.createdBy?.displayName ?? '—'}</TableCell>
                <TableCell><Badge variant={v.approvalStatus === 'APPROVED' ? 'default' : 'outline'}>{v.approvalStatus}</Badge></TableCell>
                <TableCell className="flex gap-1">
                  {v.approvalStatus === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'properties.valuation.approve') && (
                    <>
                      <Button size="sm" onClick={async () => { try { await reviewValuationFn({ data: { id: v.id, decision: 'APPROVE' } }); await queryClient.invalidateQueries({ queryKey: ['pm', 'valuations'] }); toast.success('Valuation approved & locked.') } catch (err) { toast.error(err instanceof Error ? err.message : 'Failed') } }}>Approve</Button>
                      <Button size="sm" variant="destructive" onClick={async () => { await reviewValuationFn({ data: { id: v.id, decision: 'REJECT' } }); await queryClient.invalidateQueries({ queryKey: ['pm', 'valuations'] }) }}>Reject</Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            )) : <TableRow><TableCell colSpan={7} className="h-24 text-center text-sm text-emerald-900/55">No valuations recorded yet.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
