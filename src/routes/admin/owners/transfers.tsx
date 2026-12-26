import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Plus, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/ui/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { listOwnersDirectoryFn } from '@/modules/owners/interface/owners-fns'
import { listOwnershipRegistryFn } from '@/modules/owners/interface/ownership-fns'
import {
  advanceOwnershipTransferFn,
  createOwnershipTransferFn,
  listOwnershipTransfersFn,
  reverseCompletedTransferFn,
} from '@/modules/owners/interface/transfers-agreements-fns'

export const Route = createFileRoute('/admin/owners/transfers')({
  component: OwnershipTransfersPage,
})

function OwnershipTransfersPage() {
  const { adminUser } = Route.useRouteContext()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    transferType: 'PARTIAL_TRANSFER' as
      | 'FULL_TRANSFER'
      | 'PARTIAL_TRANSFER'
      | 'SALE'
      | 'INHERITANCE'
      | 'GIFT'
      | 'LEGAL_SETTLEMENT'
      | 'OWNERSHIP_CORRECTION'
      | 'COMPANY_RESTRUCTURING',
    propertyId: '',
    fromOwnershipId: '',
    toOwnerId: '',
    transferredPercentage: 25,
    effectiveDate: new Date().toISOString().slice(0, 10),
    transferPrice: '',
    reason: '',
  })

  const trfQ = useQuery({ queryKey: queryKeys.ownershipTransfers(adminUser.activeCompanyId), queryFn: () => listOwnershipTransfersFn() })
  const propsQ = useQuery({ queryKey: queryKeys.pmProperties(adminUser.activeCompanyId), queryFn: () => listPmPropertiesFn({ data: { page: 1, pageSize: 100 } }) })
  const ownersQ = useQuery({ queryKey: queryKeys.ownersList(adminUser.activeCompanyId, { page: 1, pageSize: 100 }), queryFn: () => listOwnersDirectoryFn({ data: { page: 1, pageSize: 100 } }) })
  const regQ = useQuery({ queryKey: queryKeys.ownershipRegistry(adminUser.activeCompanyId, { includeHistory: false }), queryFn: () => listOwnershipRegistryFn({ data: { includeHistory: false } }) })

  const activeShares = (regQ.data ?? []).flatMap((g) =>
    g.shares.filter((s) => s.isActive).map((s) => ({
      ...s,
      propertyId: g.propertyId,
      targetLabelEn: g.targetLabelEn,
    })),
  )

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const src = activeShares.find((s) => s.id === form.fromOwnershipId)
      await createOwnershipTransferFn({
        data: {
          transferType: form.transferType,
          scopeLevel: src?.scopeLevel as 'PROPERTY' | 'BUILDING' | 'UNIT' ?? 'PROPERTY',
          propertyId: src?.propertyId ?? form.propertyId,
          effectiveDate: form.effectiveDate,
          transferPrice: form.transferPrice ? Number(form.transferPrice) : null,
          idempotencyKey: `trf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          reason: form.reason || null,
          lines: [
            {
              fromOwnerId: src?.owner.id ?? null,
              fromOwnershipId: src?.id ?? null,
              toOwnerId: form.toOwnerId,
              rightType: (src?.rightType as 'LEGAL_OWNERSHIP') ?? 'LEGAL_OWNERSHIP',
              transferredPercentage: Number(form.transferredPercentage),
            },
          ],
        },
      })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setOpen(false)
      toast.success('Ownership transfer request created.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Transfer creation failed')
    }
  }

  const advance = async (
    id: string,
    targetStatus: 'OWNERSHIP_VERIFICATION' | 'DOCUMENT_REVIEW' | 'PENDING_APPROVAL' | 'APPROVED' | 'EXECUTED' | 'COMPLETED',
  ) => {
    try {
      await advanceOwnershipTransferFn({ data: { id, targetStatus } })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      toast.success(`Transfer moved to ${targetStatus}.`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ownership Transfers"
        subtitle="Controlled atomic workflow: Draft → Ownership Verification → Document Review → Approval (SoD) → Execution → Reconciliation → Completed."
        actions={
          hasClientPermission(adminUser, 'owners.transfer.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button size="sm" className="gap-1.5"><Plus className="h-4 w-4" /> New Transfer Request</Button></DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>Create Ownership Transfer</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>Transfer Type</Label>
                      <select className="h-10 w-full rounded-md border px-2 text-sm" value={form.transferType} onChange={(e) => setForm({ ...form, transferType: e.target.value as typeof form.transferType })}>
                        <option value="PARTIAL_TRANSFER">Partial Transfer</option>
                        <option value="FULL_TRANSFER">Full Transfer</option>
                        <option value="SALE">Sale</option>
                        <option value="INHERITANCE">Inheritance</option>
                        <option value="GIFT">Gift</option>
                        <option value="LEGAL_SETTLEMENT">Legal Settlement</option>
                        <option value="OWNERSHIP_CORRECTION">Ownership Correction</option>
                        <option value="COMPANY_RESTRUCTURING">Company Restructuring</option>
                      </select>
                    </div>
                    <div>
                      <Label>Source Ownership Share</Label>
                      <select className="h-10 w-full rounded-md border px-2 text-sm" value={form.fromOwnershipId} onChange={(e) => setForm({ ...form, fromOwnershipId: e.target.value })}>
                        <option value="">Select share (or pick property below)</option>
                        {activeShares.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.owner.nameEn} ({s.ownershipPercentage}%) — {s.targetLabelEn}
                          </option>
                        ))}
                      </select>
                    </div>
                    {!form.fromOwnershipId && (
                      <div className="sm:col-span-2">
                        <Label>Property *</Label>
                        <select required className="h-10 w-full rounded-md border px-2 text-sm" value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value })}>
                          <option value="">Select property...</option>
                          {(propsQ.data?.items ?? []).map((p) => <option key={p.id} value={p.id}>{p.nameEn}</option>)}
                        </select>
                      </div>
                    )}
                    <div>
                      <Label>New Owner (Recipient) *</Label>
                      <select required className="h-10 w-full rounded-md border px-2 text-sm" value={form.toOwnerId} onChange={(e) => setForm({ ...form, toOwnerId: e.target.value })}>
                        <option value="">Select recipient...</option>
                        {(ownersQ.data?.items ?? []).map((o) => <option key={o.id} value={o.id}>{o.nameEn} ({o.code})</option>)}
                      </select>
                    </div>
                    <div>
                      <Label>Transferred %</Label>
                      <Input type="number" step="0.01" min="0.01" max="100" required value={form.transferredPercentage} onChange={(e) => setForm({ ...form, transferredPercentage: Number(e.target.value) })} />
                    </div>
                    <div><Label>Effective Date</Label><Input type="date" required value={form.effectiveDate} onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })} /></div>
                    <div><Label>Transfer Price</Label><Input type="number" step="0.01" min="0" value={form.transferPrice} onChange={(e) => setForm({ ...form, transferPrice: e.target.value })} /></div>
                  </div>
                  <div><Label>Reason / Legal Reference</Label><Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit">Create Request</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="space-y-4">
        {(trfQ.data ?? []).length === 0 ? (
          <div className="rounded-xl border border-emerald-900/10 bg-white p-10 text-center text-sm text-emerald-900/55">
            No ownership transfer requests yet.
          </div>
        ) : (
          trfQ.data?.map((t) => (
            <Card key={t.id}>
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                  <span>
                    <span className="font-mono text-sm">{t.transferNumber}</span> · {t.property.nameEn}
                    <Badge variant="outline" className="ms-2 text-[10px]">{t.transferType}</Badge>
                  </span>
                  <StatusBadge status={t.status} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-4 text-emerald-900/75">
                  <span>Effective: <strong className="font-mono">{t.effectiveDate}</strong></span>
                  {t.transferPrice != null && <span>Price: <strong className="font-mono">{t.transferPrice} {t.currency?.code ?? ''}</strong></span>}
                  <Badge variant="outline">{t.preserveActiveLeases ? 'Active Leases Preserved' : 'Lease Review'}</Badge>
                  <Badge variant="outline">{t.liabilitiesExcluded ? 'Prior Liabilities Excluded' : 'Assumes Liabilities'}</Badge>
                </div>

                <div className="grid gap-2 md:grid-cols-2">
                  {t.details.map((d) => (
                    <div key={d.id} className="flex items-center justify-between rounded-lg border border-emerald-900/10 bg-emerald-50/40 p-3">
                      <div>
                        <p className="text-[11px] text-emerald-900/55">Before</p>
                        <p className="font-semibold">{d.fromOwner?.nameEn ?? 'New Issue'}</p>
                        <p className="font-mono">{d.beforePercentage != null ? `${d.beforePercentage}% → ${d.afterPercentage}%` : '—'}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-emerald-700" />
                      <div className="text-end">
                        <p className="text-[11px] text-emerald-900/55">Recipient (+{d.transferredPercentage}%)</p>
                        <p className="font-semibold text-emerald-800">{d.toOwner.nameEn}</p>
                        <p className="font-mono">{d.rightType}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  {t.status === 'DRAFT' && hasClientPermission(adminUser, 'owners.transfer.review') && (
                    <Button size="sm" variant="outline" onClick={() => advance(t.id, 'OWNERSHIP_VERIFICATION')}>Start Verification</Button>
                  )}
                  {t.status === 'OWNERSHIP_VERIFICATION' && hasClientPermission(adminUser, 'owners.transfer.review') && (
                    <Button size="sm" variant="outline" onClick={() => advance(t.id, 'DOCUMENT_REVIEW')}>Document Review</Button>
                  )}
                  {t.status === 'DOCUMENT_REVIEW' && hasClientPermission(adminUser, 'owners.transfer.review') && (
                    <Button size="sm" variant="outline" onClick={() => advance(t.id, 'PENDING_APPROVAL')}>Submit for Approval</Button>
                  )}
                  {t.status === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'owners.transfer.approve') && (
                    <Button size="sm" onClick={() => advance(t.id, 'APPROVED')}>Approve Transfer</Button>
                  )}
                  {t.status === 'APPROVED' && hasClientPermission(adminUser, 'owners.transfer.execute') && (
                    <Button size="sm" onClick={() => { if (window.confirm('Execute ownership transfer atomically? Prior shares will be ended immutably.')) void advance(t.id, 'EXECUTED') }}>Execute Atomically</Button>
                  )}
                  {t.status === 'EXECUTED' && hasClientPermission(adminUser, 'owners.transfer.execute') && (
                    <Button size="sm" onClick={() => advance(t.id, 'COMPLETED')}>Mark Completed</Button>
                  )}
                  {t.status === 'COMPLETED' && hasClientPermission(adminUser, 'owners.transfer.reverse') && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        const reason = window.prompt('Reason for controlled reversal:')
                        if (!reason) return
                        await reverseCompletedTransferFn({
                          data: { transferId: t.id, reason, effectiveDate: new Date().toISOString().slice(0, 10) },
                        })
                        await qc.invalidateQueries({ queryKey: ['owners'] })
                        toast.success('Controlled reversal transfer drafted.')
                      }}
                    >
                      <RotateCcw className="me-1 h-3.5 w-3.5" /> Reverse Transfer
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
