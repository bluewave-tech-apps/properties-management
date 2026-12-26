import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Plus, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/ui/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { listOwnersDirectoryFn } from '@/modules/owners/interface/owners-fns'
import {
  createOwnershipShareFn,
  listOwnershipRegistryFn,
  reviewOwnershipShareFn,
} from '@/modules/owners/interface/ownership-fns'
import { OwnershipBar } from '@/modules/owners/presentation/ownership-bar'

export const Route = createFileRoute('/admin/owners/registry')({
  component: OwnershipRegistryPage,
})

function OwnershipRegistryPage() {
  const { adminUser } = Route.useRouteContext()
  const qc = useQueryClient()
  const [includeHistory, setIncludeHistory] = useState(false)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    scopeLevel: 'PROPERTY' as 'PROPERTY' | 'BUILDING' | 'UNIT',
    propertyId: '',
    ownerId: '',
    ownershipType: 'FULL' as 'FULL' | 'JOINT' | 'FRACTIONAL' | 'CORPORATE' | 'UNDIVIDED_SHARE',
    rightType: 'LEGAL_OWNERSHIP' as 'LEGAL_OWNERSHIP' | 'USUFRUCT' | 'SURFACE_RIGHT' | 'LONG_LEASEHOLD' | 'OTHER_REAL_RIGHT',
    ownershipPercentage: 100,
    effectiveFrom: new Date().toISOString().slice(0, 10),
  })

  const regQ = useQuery({
    queryKey: queryKeys.ownershipRegistry(adminUser.activeCompanyId, { includeHistory }),
    queryFn: () => listOwnershipRegistryFn({ data: { includeHistory } }),
  })
  const propsQ = useQuery({
    queryKey: queryKeys.pmProperties(adminUser.activeCompanyId),
    queryFn: () => listPmPropertiesFn({ data: { page: 1, pageSize: 100 } }),
  })
  const ownersQ = useQuery({
    queryKey: queryKeys.ownersList(adminUser.activeCompanyId, { page: 1, pageSize: 100 }),
    queryFn: () => listOwnersDirectoryFn({ data: { page: 1, pageSize: 100 } }),
  })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createOwnershipShareFn({ data: { ...form, ownershipPercentage: Number(form.ownershipPercentage) } })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setOpen(false)
      toast.success('Ownership share added (pending verification).')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to assign ownership share')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ownership Registry"
        subtitle="Legal ownership & usufruct rights at Property, Building, and Unit levels with cross-level double-count protection."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-emerald-900/75">
              <input type="checkbox" checked={includeHistory} onChange={(e) => setIncludeHistory(e.target.checked)} />
              Show Historical
            </label>
            {hasClientPermission(adminUser, 'owners.share.create') && (
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-1.5"><Plus className="h-4 w-4" /> Add Ownership Share</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Assign Legal Ownership Share</DialogTitle></DialogHeader>
                  <form onSubmit={handleCreate} className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label>Property *</Label>
                        <select required className="h-10 w-full rounded-md border px-2 text-sm" value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value })}>
                          <option value="">Select property...</option>
                          {(propsQ.data?.items ?? []).map((p) => <option key={p.id} value={p.id}>{p.code} — {p.nameEn}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>Owner *</Label>
                        <select required className="h-10 w-full rounded-md border px-2 text-sm" value={form.ownerId} onChange={(e) => setForm({ ...form, ownerId: e.target.value })}>
                          <option value="">Select owner...</option>
                          {(ownersQ.data?.items ?? []).map((o) => <option key={o.id} value={o.id}>{o.code} — {o.nameEn}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>Right Type</Label>
                        <select className="h-10 w-full rounded-md border px-2 text-sm" value={form.rightType} onChange={(e) => setForm({ ...form, rightType: e.target.value as typeof form.rightType })}>
                          <option value="LEGAL_OWNERSHIP">Legal Ownership</option>
                          <option value="USUFRUCT">Usufruct</option>
                          <option value="SURFACE_RIGHT">Surface Right</option>
                          <option value="LONG_LEASEHOLD">Long Leasehold</option>
                          <option value="OTHER_REAL_RIGHT">Other Real Right</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>Ownership Type</Label>
                        <select className="h-10 w-full rounded-md border px-2 text-sm" value={form.ownershipType} onChange={(e) => setForm({ ...form, ownershipType: e.target.value as typeof form.ownershipType })}>
                          <option value="FULL">Full Ownership</option>
                          <option value="JOINT">Joint Ownership</option>
                          <option value="FRACTIONAL">Fractional</option>
                          <option value="CORPORATE">Corporate</option>
                          <option value="UNDIVIDED_SHARE">Undivided Share</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>Share Percentage (≤ 100%)</Label>
                        <Input type="number" step="0.01" min="0.01" max="100" required value={form.ownershipPercentage} onChange={(e) => setForm({ ...form, ownershipPercentage: Number(e.target.value) })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Effective From</Label>
                        <Input type="date" required value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                      <Button type="submit">Save Share</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        }
      />

      {(regQ.data ?? []).length === 0 ? (
        <div className="rounded-xl border border-emerald-900/10 bg-white p-10 text-center text-sm text-emerald-900/55">
          No ownership shares recorded yet.
        </div>
      ) : (
        <div className="space-y-4">
          {regQ.data?.map((grp) => (
            <Card key={grp.key}>
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                  <span>
                    {grp.targetLabelEn}
                    <Badge variant="outline" className="ms-2 text-[10px]">{grp.scopeLevel}</Badge>
                    <Badge variant="outline" className="ms-1 text-[10px]">{grp.rightType}</Badge>
                  </span>
                  {grp.completeness.isIncomplete && (
                    <Badge className="bg-amber-100 text-amber-900">Incomplete ({grp.completeness.totalPercentage}%)</Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <OwnershipBar
                  totalPct={grp.completeness.totalPercentage}
                  isCompleteWithRounding={grp.completeness.isCompleteWithRoundingRemainder}
                  segments={grp.shares
                    .filter((s) => s.isActive && s.verificationStatus !== 'REJECTED')
                    .map((s) => ({
                      label: s.owner.nameEn,
                      pct: s.ownershipPercentage,
                      verified: s.verificationStatus === 'VERIFIED' || s.verificationStatus === 'APPROVED',
                    }))}
                />
                <div className="overflow-x-auto rounded-lg border border-emerald-900/10">
                  <Table>
                    <TableHeader><TableRow><TableHead>Owner</TableHead><TableHead>Type</TableHead><TableHead>Share %</TableHead><TableHead>Status</TableHead><TableHead>Effective</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {grp.shares.map((s) => (
                        <TableRow key={s.id} className={s.isActive ? '' : 'opacity-60'}>
                          <TableCell className="text-xs font-medium">{s.owner.nameEn} ({s.owner.code})</TableCell>
                          <TableCell className="text-xs">{s.ownershipType}</TableCell>
                          <TableCell className="font-mono text-xs font-semibold">{s.ownershipPercentage}%</TableCell>
                          <TableCell><StatusBadge status={s.verificationStatus} /></TableCell>
                          <TableCell className="font-mono text-xs">{s.effectiveFrom} → {s.effectiveTo ?? 'Present'}</TableCell>
                          <TableCell className="flex gap-1.5">
                            {s.isActive && s.verificationStatus === 'PENDING_VERIFICATION' && hasClientPermission(adminUser, 'owners.share.verify') && (
                              <Button size="sm" variant="outline" onClick={async () => { await reviewOwnershipShareFn({ data: { id: s.id, decision: 'VERIFIED' } }); await qc.invalidateQueries({ queryKey: ['owners'] }); toast.success('Share verified.') }}>
                                <CheckCircle2 className="me-1 h-3.5 w-3.5" /> Verify
                              </Button>
                            )}
                            {s.isActive && s.verificationStatus === 'VERIFIED' && hasClientPermission(adminUser, 'owners.share.approve') && (
                              <Button size="sm" onClick={async () => { await reviewOwnershipShareFn({ data: { id: s.id, decision: 'APPROVED' } }); await qc.invalidateQueries({ queryKey: ['owners'] }); toast.success('Share approved & locked.') }}>
                                <ShieldCheck className="me-1 h-3.5 w-3.5" /> Approve
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
