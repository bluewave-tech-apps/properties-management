import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Plus } from 'lucide-react'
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
import { listBranchesFn } from '@/modules/organization/interface/server-fns'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { listOwnersDirectoryFn } from '@/modules/owners/interface/owners-fns'
import {
  approveAgreementVersionFn,
  createAgreementVersionFn,
  createOwnerAgreementFn,
  listOwnerAgreementsFn,
  terminateOwnerAgreementFn,
} from '@/modules/owners/interface/transfers-agreements-fns'

export const Route = createFileRoute('/admin/owners/agreements')({
  component: OwnerAgreementsPage,
})

function OwnerAgreementsPage() {
  const { adminUser } = Route.useRouteContext()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    branchId: '',
    agreementType: 'OWNER_FINANCIAL' as 'PROPERTY_MANAGEMENT' | 'OWNER_FINANCIAL' | 'JOINT_OWNERSHIP' | 'SPECIAL_AUTHORIZATION',
    titleEn: '',
    titleAr: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '2027-12-31',
    propertyId: '',
    ownerId: '',
    distMethod: 'FIXED_PERCENTAGE' as const,
    distPct: 50,
  })

  const agrQ = useQuery({ queryKey: queryKeys.ownerAgreements(adminUser.activeCompanyId), queryFn: () => listOwnerAgreementsFn() })
  const branchesQ = useQuery({ queryKey: queryKeys.branches(adminUser.activeCompanyId), queryFn: () => listBranchesFn({ data: {} }) })
  const propsQ = useQuery({ queryKey: queryKeys.pmProperties(adminUser.activeCompanyId), queryFn: () => listPmPropertiesFn({ data: { page: 1, pageSize: 100 } }) })
  const ownersQ = useQuery({ queryKey: queryKeys.ownersList(adminUser.activeCompanyId, { page: 1, pageSize: 100 }), queryFn: () => listOwnersDirectoryFn({ data: { page: 1, pageSize: 100 } }) })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const branchId = form.branchId || branchesQ.data?.[0]?.id
      if (!branchId) {
        toast.error('Select a branch first.')
        return
      }
      await createOwnerAgreementFn({
        data: {
          branchId,
          agreementType: form.agreementType,
          titleEn: form.titleEn,
          titleAr: form.titleAr,
          startDate: form.startDate,
          endDate: form.endDate,
          propertyId: form.propertyId || undefined,
          ownerIds: [form.ownerId],
          distributionRules: [
            {
              ownerId: form.ownerId,
              category: 'RENTAL_INCOME',
              method: form.distMethod,
              fixedPercentage: Number(form.distPct),
              priorityOrder: 1,
            },
          ],
        },
      })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setOpen(false)
      toast.success('Owner agreement & v1 created.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create agreement')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owner Agreements & Immutable Versions"
        subtitle="Manage Property Management, Financial, Joint Ownership, and Special Authorization agreements with independent revenue distribution rules."
        actions={
          hasClientPermission(adminUser, 'owners.agreement.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button size="sm" className="gap-1.5"><Plus className="h-4 w-4" /> New Agreement</Button></DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>Create Owner Agreement</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>Agreement Type</Label>
                      <select className="h-10 w-full rounded-md border px-2 text-sm" value={form.agreementType} onChange={(e) => setForm({ ...form, agreementType: e.target.value as typeof form.agreementType })}>
                        <option value="PROPERTY_MANAGEMENT">Property Management</option>
                        <option value="OWNER_FINANCIAL">Owner Financial</option>
                        <option value="JOINT_OWNERSHIP">Joint Ownership</option>
                        <option value="SPECIAL_AUTHORIZATION">Special Authorization</option>
                      </select>
                    </div>
                    <div>
                      <Label>Branch *</Label>
                      <select className="h-10 w-full rounded-md border px-2 text-sm" value={form.branchId || branchesQ.data?.[0]?.id || ''} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                        {(branchesQ.data ?? []).map((b) => <option key={b.id} value={b.id}>{b.nameEn}</option>)}
                      </select>
                    </div>
                    <div><Label>Title (EN) *</Label><Input required value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} /></div>
                    <div><Label>Title (AR) *</Label><Input dir="rtl" required value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} /></div>
                    <div><Label>Start Date</Label><Input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
                    <div><Label>End Date</Label><Input type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
                    <div>
                      <Label>Owner Party *</Label>
                      <select required className="h-10 w-full rounded-md border px-2 text-sm" value={form.ownerId} onChange={(e) => setForm({ ...form, ownerId: e.target.value })}>
                        <option value="">Select owner...</option>
                        {(ownersQ.data?.items ?? []).map((o) => <option key={o.id} value={o.id}>{o.nameEn}</option>)}
                      </select>
                    </div>
                    <div>
                      <Label>Property Scope</Label>
                      <select className="h-10 w-full rounded-md border px-2 text-sm" value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value })}>
                        <option value="">Optional...</option>
                        {(propsQ.data?.items ?? []).map((p) => <option key={p.id} value={p.id}>{p.nameEn}</option>)}
                      </select>
                    </div>
                    <div>
                      <Label>Distribution Method</Label>
                      <select className="h-10 w-full rounded-md border px-2 text-sm" value={form.distMethod} onChange={(e) => setForm({ ...form, distMethod: e.target.value as typeof form.distMethod })}>
                        <option value="OWNERSHIP_PERCENTAGE">Ownership %</option>
                        <option value="FIXED_PERCENTAGE">Fixed % (Independent)</option>
                        <option value="FIXED_AMOUNT">Fixed Amount</option>
                        <option value="CUSTOM">Custom</option>
                        <option value="PRIORITY_BASED">Priority-Based</option>
                        <option value="HYBRID">Hybrid</option>
                      </select>
                    </div>
                    <div><Label>Distribution %</Label><Input type="number" step="0.01" min="0" max="100" value={form.distPct} onChange={(e) => setForm({ ...form, distPct: Number(e.target.value) })} /></div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit">Create Agreement</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="space-y-4">
        {(agrQ.data ?? []).length === 0 ? (
          <div className="rounded-xl border border-emerald-900/10 bg-white p-10 text-center text-sm text-emerald-900/55">
            No owner agreements created yet.
          </div>
        ) : (
          agrQ.data?.map((a) => (
            <Card key={a.id}>
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                  <span>
                    <span className="font-mono text-sm">{a.agreementNumber}</span> · {a.titleEn}
                    <Badge variant="outline" className="ms-2 text-[10px]">{a.agreementType}</Badge>
                    <Badge variant="outline" className="ms-1 text-[10px]">v{a.currentVersionNo}</Badge>
                  </span>
                  <StatusBadge status={a.status} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <p className="text-emerald-900/70">Period: <strong className="font-mono">{a.startDate} → {a.endDate}</strong> · Parties: {a.parties.map((p) => p.partyName).join(', ') || '—'}</p>
                <div className="space-y-2">
                  {a.versions.map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-900/10 bg-emerald-50/30 p-3">
                      <div>
                        <p className="font-semibold">Version v{v.versionNo} — {v.changeSummary ?? 'Snapshot'}</p>
                        <p className="text-emerald-900/60">
                          Rules: {v.distributionRules.map((r) => `${r.owner.nameEn} (${r.method}${r.fixedPercentage != null ? ` ${r.fixedPercentage}%` : ''})`).join(' · ') || 'Default legal share'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={v.status} />
                        {v.status !== 'APPROVED' && hasClientPermission(adminUser, 'owners.agreement.approve') && (
                          <Button size="sm" onClick={async () => { await approveAgreementVersionFn({ data: { versionId: v.id } }); await qc.invalidateQueries({ queryKey: ['owners'] }); toast.success(`Version v${v.versionNo} approved & locked.`) }}>
                            <CheckCircle2 className="me-1 h-3.5 w-3.5" /> Approve
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {hasClientPermission(adminUser, 'owners.agreement.update') && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        const summary = window.prompt('Describe change for new version:')
                        if (!summary) return
                        await createAgreementVersionFn({ data: { agreementId: a.id, effectiveFrom: new Date().toISOString().slice(0, 10), changeSummary: summary } })
                        await qc.invalidateQueries({ queryKey: ['owners'] })
                        toast.success('New agreement version created.')
                      }}
                    >
                      Create New Version
                    </Button>
                  )}
                  {a.status === 'ACTIVE' && hasClientPermission(adminUser, 'owners.agreement.terminate') && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        const reason = window.prompt('Termination reason (financial obligations preserved):')
                        if (!reason) return
                        await terminateOwnerAgreementFn({ data: { id: a.id, reason } })
                        await qc.invalidateQueries({ queryKey: ['owners'] })
                        toast.success('Agreement terminated.')
                      }}
                    >
                      Terminate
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
