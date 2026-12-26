import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/ui/status-badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import { getLookupsFn } from '@/modules/organization/interface/server-fns'
import { listOwnersDirectoryFn } from '@/modules/owners/interface/owners-fns'
import {
  createOwnerPayoutFn,
  listOwnerPayoutsFn,
  transitionOwnerPayoutFn,
} from '@/modules/owners/interface/financials-docs-fns'

export const Route = createFileRoute('/admin/owners/payouts')({
  component: OwnerPayoutsPage,
})

function OwnerPayoutsPage() {
  const { adminUser } = Route.useRouteContext()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    ownerId: '',
    currencyId: '',
    paymentMethod: 'BANK_TRANSFER' as 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'OTHER',
    requestedAmount: 1000,
    deductionsAmount: 0,
    retentionsAmount: 0,
    notes: '',
  })

  const payoutsQ = useQuery({ queryKey: queryKeys.ownerPayouts(adminUser.activeCompanyId), queryFn: () => listOwnerPayoutsFn() })
  const ownersQ = useQuery({ queryKey: queryKeys.ownersList(adminUser.activeCompanyId, { page: 1, pageSize: 100 }), queryFn: () => listOwnersDirectoryFn({ data: { page: 1, pageSize: 100 } }) })
  const lookupsQ = useQuery({ queryKey: queryKeys.lookups, queryFn: () => getLookupsFn() })
  const currencies = lookupsQ.data?.currencies ?? []

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createOwnerPayoutFn({
        data: {
          ...form,
          currencyId: form.currencyId || currencies[0]?.id,
          requestedAmount: Number(form.requestedAmount),
          deductionsAmount: Number(form.deductionsAmount),
          retentionsAmount: Number(form.retentionsAmount),
          idempotencyKey: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        },
      })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setOpen(false)
      toast.success('Payout request created (pending approval).')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Payout request failed')
    }
  }

  const transition = async (
    id: string,
    targetStatus: 'APPROVED' | 'PROCESSING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REVERSED',
    extra?: { externalReference?: string; reason?: string },
  ) => {
    try {
      await transitionOwnerPayoutFn({ data: { id, targetStatus, ...extra } })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      toast.success(`Payout moved to ${targetStatus}.`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owner Payouts"
        subtitle="Enforces payable balance limits, verified bank accounts, separation of duties (SoD), dual-approval thresholds, idempotency, and controlled reversals."
        actions={
          hasClientPermission(adminUser, 'owners.payout.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button size="sm" className="gap-1.5"><Plus className="h-4 w-4" /> Request Payout</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Create Payout Request</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>Owner *</Label>
                      <select required className="h-10 w-full rounded-md border px-2 text-sm" value={form.ownerId} onChange={(e) => setForm({ ...form, ownerId: e.target.value })}>
                        <option value="">Select owner...</option>
                        {(ownersQ.data?.items ?? []).map((o) => <option key={o.id} value={o.id}>{o.nameEn}</option>)}
                      </select>
                    </div>
                    <div>
                      <Label>Method</Label>
                      <select className="h-10 w-full rounded-md border px-2 text-sm" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as typeof form.paymentMethod })}>
                        <option value="CASH">Cash</option>
                        <option value="BANK_TRANSFER">Bank Transfer</option>
                        <option value="CHEQUE">Cheque</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                    <div><Label>Requested Amount</Label><Input type="number" step="0.01" min="0.01" required value={form.requestedAmount} onChange={(e) => setForm({ ...form, requestedAmount: Number(e.target.value) })} /></div>
                    <div>
                      <Label>Currency</Label>
                      <select className="h-10 w-full rounded-md border px-2 text-sm" value={form.currencyId || currencies[0]?.id || ''} onChange={(e) => setForm({ ...form, currencyId: e.target.value })}>
                        {currencies.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
                      </select>
                    </div>
                    <div><Label>Deductions</Label><Input type="number" step="0.01" min="0" value={form.deductionsAmount} onChange={(e) => setForm({ ...form, deductionsAmount: Number(e.target.value) })} /></div>
                    <div><Label>Retentions</Label><Input type="number" step="0.01" min="0" value={form.retentionsAmount} onChange={(e) => setForm({ ...form, retentionsAmount: Number(e.target.value) })} /></div>
                  </div>
                  <div><Label>Notes</Label><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit">Submit Request</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader><TableRow><TableHead>Payout #</TableHead><TableHead>Owner</TableHead><TableHead>Method / Bank</TableHead><TableHead>Net Payable</TableHead><TableHead>Paid</TableHead><TableHead>Status</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
          <TableBody>
            {(payoutsQ.data ?? []).length === 0 ? (
              <TableRow><TableCell colSpan={7} className="h-24 text-center text-sm text-emerald-900/55">No payout requests yet.</TableCell></TableRow>
            ) : payoutsQ.data?.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-mono text-xs">{p.payoutNumber}</TableCell>
                <TableCell className="text-xs font-medium">{p.owner.nameEn}</TableCell>
                <TableCell className="text-xs"><Badge variant="outline">{p.paymentMethod}</Badge>{p.bankAccount?.ibanMasked ? <div className="mt-1 font-mono text-[10px]">{p.bankAccount.ibanMasked}</div> : null}</TableCell>
                <TableCell className="font-mono text-xs font-semibold">{p.netPayableAmount} {p.currency.code}</TableCell>
                <TableCell className="font-mono text-xs">{p.paidAmount} {p.currency.code}</TableCell>
                <TableCell><StatusBadge status={p.status} /></TableCell>
                <TableCell className="flex flex-wrap gap-1.5">
                  {p.status === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'owners.payout.approve') && (
                    <Button size="sm" onClick={() => transition(p.id, 'APPROVED')}>Approve</Button>
                  )}
                  {p.status === 'APPROVED' && hasClientPermission(adminUser, 'owners.payout.execute') && (
                    <Button size="sm" variant="outline" onClick={() => transition(p.id, 'PROCESSING')}>Process</Button>
                  )}
                  {p.status === 'PROCESSING' && hasClientPermission(adminUser, 'owners.payout.execute') && (
                    <Button
                      size="sm"
                      onClick={() => {
                        const ref = window.prompt('Enter bank/payment execution reference:')
                        if (!ref) return
                        void transition(p.id, 'PAID', { externalReference: ref })
                      }}
                    >
                      Confirm Paid
                    </Button>
                  )}
                  {p.status === 'PAID' && hasClientPermission(adminUser, 'owners.payout.reverse') && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const reason = window.prompt('Reason for controlled payout reversal:')
                        if (!reason) return
                        void transition(p.id, 'REVERSED', { reason })
                      }}
                    >
                      <RotateCcw className="me-1 h-3.5 w-3.5" /> Reverse
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
