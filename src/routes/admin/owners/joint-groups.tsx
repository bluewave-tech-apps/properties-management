import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Plus, Vote } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { listOwnersDirectoryFn } from '@/modules/owners/interface/owners-fns'
import {
  createJointGroupFn,
  createOwnershipDisputeFn,
  listJointGroupsFn,
  recordOwnerVoteFn,
} from '@/modules/owners/interface/ownership-fns'

export const Route = createFileRoute('/admin/owners/joint-groups')({
  component: JointOwnershipPage,
})

function JointOwnershipPage() {
  const { adminUser } = Route.useRouteContext()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    nameEn: '',
    nameAr: '',
    propertyId: '',
    approvalPolicy: 'OWNERSHIP_WEIGHTED_MAJORITY' as
      | 'UNANIMOUS'
      | 'MAJORITY_OF_OWNERS'
      | 'OWNERSHIP_WEIGHTED_MAJORITY'
      | 'AUTHORIZED_REPRESENTATIVE'
      | 'CONTRACT_BASED'
      | 'LEGALLY_REQUIRED',
    quorumPercent: 50.01,
    silenceCountsAsApproval: false,
    ownerId1: '',
    pct1: 50,
    ownerId2: '',
    pct2: 50,
  })

  const groupsQ = useQuery({ queryKey: queryKeys.jointGroups(adminUser.activeCompanyId), queryFn: () => listJointGroupsFn() })
  const propsQ = useQuery({ queryKey: queryKeys.pmProperties(adminUser.activeCompanyId), queryFn: () => listPmPropertiesFn({ data: { page: 1, pageSize: 100 } }) })
  const ownersQ = useQuery({ queryKey: queryKeys.ownersList(adminUser.activeCompanyId, { page: 1, pageSize: 100 }), queryFn: () => listOwnersDirectoryFn({ data: { page: 1, pageSize: 100 } }) })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const today = new Date().toISOString().slice(0, 10)
      const members = [
        { ownerId: form.ownerId1, ownershipPercentage: Number(form.pct1), isPrimaryContact: true, effectiveFrom: today },
        ...(form.ownerId2 ? [{ ownerId: form.ownerId2, ownershipPercentage: Number(form.pct2), isPrimaryContact: false, effectiveFrom: today }] : []),
      ]
      await createJointGroupFn({
        data: {
          nameEn: form.nameEn,
          nameAr: form.nameAr,
          propertyId: form.propertyId,
          approvalPolicy: form.approvalPolicy,
          quorumPercent: Number(form.quorumPercent),
          silenceCountsAsApproval: form.silenceCountsAsApproval,
          members,
        },
      })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setOpen(false)
      toast.success('Joint ownership group created.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create group')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Joint Ownership Groups"
        subtitle="Configure co-owner groups, voting policies, owner approvals (silence never equals approval by default), and disputes."
        actions={
          hasClientPermission(adminUser, 'owners.joint_group.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button size="sm" className="gap-1.5"><Plus className="h-4 w-4" /> Create Group</Button></DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>Create Joint Ownership Group</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
                    <div><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
                    <div>
                      <Label>Property *</Label>
                      <select required className="h-10 w-full rounded-md border px-2 text-sm" value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value })}>
                        <option value="">Select...</option>
                        {(propsQ.data?.items ?? []).map((p) => <option key={p.id} value={p.id}>{p.nameEn}</option>)}
                      </select>
                    </div>
                    <div>
                      <Label>Approval Policy</Label>
                      <select className="h-10 w-full rounded-md border px-2 text-sm" value={form.approvalPolicy} onChange={(e) => setForm({ ...form, approvalPolicy: e.target.value as typeof form.approvalPolicy })}>
                        <option value="UNANIMOUS">Unanimous Approval</option>
                        <option value="MAJORITY_OF_OWNERS">Majority of Owners</option>
                        <option value="OWNERSHIP_WEIGHTED_MAJORITY">Ownership-Weighted Majority</option>
                        <option value="AUTHORIZED_REPRESENTATIVE">Authorized Representative</option>
                        <option value="CONTRACT_BASED">Contract-Based</option>
                        <option value="LEGALLY_REQUIRED">Legally Required</option>
                      </select>
                    </div>
                    <div>
                      <Label>Primary Member *</Label>
                      <select required className="h-10 w-full rounded-md border px-2 text-sm" value={form.ownerId1} onChange={(e) => setForm({ ...form, ownerId1: e.target.value })}>
                        <option value="">Select owner...</option>
                        {(ownersQ.data?.items ?? []).map((o) => <option key={o.id} value={o.id}>{o.nameEn}</option>)}
                      </select>
                    </div>
                    <div><Label>Share %</Label><Input type="number" step="0.01" min="0.01" max="100" value={form.pct1} onChange={(e) => setForm({ ...form, pct1: Number(e.target.value) })} /></div>
                    <div>
                      <Label>Second Member</Label>
                      <select className="h-10 w-full rounded-md border px-2 text-sm" value={form.ownerId2} onChange={(e) => setForm({ ...form, ownerId2: e.target.value })}>
                        <option value="">Optional...</option>
                        {(ownersQ.data?.items ?? []).map((o) => <option key={o.id} value={o.id}>{o.nameEn}</option>)}
                      </select>
                    </div>
                    <div><Label>Share %</Label><Input type="number" step="0.01" min="0.01" max="100" value={form.pct2} onChange={(e) => setForm({ ...form, pct2: Number(e.target.value) })} /></div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit">Create Group</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="space-y-4">
        {(groupsQ.data ?? []).length === 0 ? (
          <div className="rounded-xl border border-emerald-900/10 bg-white p-10 text-center text-sm text-emerald-900/55">
            No joint ownership groups created yet.
          </div>
        ) : (
          groupsQ.data?.map((g) => (
            <Card key={g.id}>
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                  <span>{g.nameEn} <span className="font-mono text-xs text-emerald-900/55">({g.code})</span></span>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline">{g.approvalPolicy}</Badge>
                    <Badge variant="outline">Quorum {g.quorumPercent}%</Badge>
                    {!g.silenceCountsAsApproval && <Badge className="bg-emerald-100 text-emerald-900">Silence ≠ Approval</Badge>}
                    {g.voteOutcome && <Badge>{g.voteOutcome.outcome}</Badge>}
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-emerald-900/65">Property: <strong>{g.property.nameEn}</strong> · Primary contact: <strong>{g.primaryOwner?.nameEn ?? '—'}</strong> (communication only, not extra voting power).</p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {g.members.map((m) => (
                    <div key={m.id} className="flex items-center justify-between rounded-lg border border-emerald-900/10 p-3 text-xs">
                      <div>
                        <p className="font-semibold">{m.owner.nameEn}</p>
                        <p className="font-mono text-emerald-900/60">{m.ownershipPercentage}% share</p>
                      </div>
                      {hasClientPermission(adminUser, 'owners.joint_group.approve') && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await recordOwnerVoteFn({
                              data: { groupId: g.id, entityId: g.id, ownerId: m.ownerId, decision: 'APPROVED' },
                            })
                            await qc.invalidateQueries({ queryKey: ['owners'] })
                            toast.success(`Vote recorded for ${m.owner.nameEn}.`)
                          }}
                        >
                          <Vote className="me-1 h-3.5 w-3.5" /> Approve
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-emerald-900/70">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    Disputes: {g.disputes.length}
                  </span>
                  {hasClientPermission(adminUser, 'owners.joint_group.disputes_manage') && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        const title = window.prompt('Dispute title:')
                        if (!title) return
                        await createOwnershipDisputeFn({
                          data: { groupId: g.id, propertyId: g.propertyId, title, description: `Logged from group ${g.code}` },
                        })
                        await qc.invalidateQueries({ queryKey: ['owners'] })
                        toast.success('Ownership dispute logged.')
                      }}
                    >
                      Log Dispute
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
