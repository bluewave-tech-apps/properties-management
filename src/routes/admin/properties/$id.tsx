import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import {
  archivePmPropertyFn,
  assignPropertyOwnershipFn,
  getPmPropertyDetailFn,
  listOwnersFn,
  removePropertyOwnershipFn,
  reviewPmPropertyFn,
  setPmPropertyPublishFn,
} from '@/modules/properties/interface/pm-properties-fns'
import {
  assignAmenityFn,
  assignClassificationFn,
  listAmenitiesFn,
  listClassificationsFn,
  removeAmenityAssignmentFn,
  removeClassificationAssignmentFn,
} from '@/modules/properties/interface/pm-catalog-fns'

export const Route = createFileRoute('/admin/properties/$id')({
  component: PropertyDetailPage,
})

function PropertyDetailPage() {
  const { id } = Route.useParams()
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [ownerForm, setOwnerForm] = useState({ ownerId: '', ownershipPercentage: '100', effectiveFrom: new Date().toISOString().slice(0, 10) })
  const [selectedClassId, setSelectedClassId] = useState('')
  const [selectedAmenityId, setSelectedAmenityId] = useState('')

  const detailQ = useQuery({ queryKey: queryKeys.pmProperty(id), queryFn: () => getPmPropertyDetailFn({ data: { id } }) })
  const ownersQ = useQuery({ queryKey: queryKeys.pmOwners(adminUser.activeCompanyId), queryFn: () => listOwnersFn(), enabled: hasClientPermission(adminUser, 'properties.owner.view') })
  const classesQ = useQuery({ queryKey: queryKeys.pmClassifications(adminUser.activeCompanyId), queryFn: () => listClassificationsFn(), enabled: hasClientPermission(adminUser, 'properties.classification.view') })
  const amenitiesQ = useQuery({ queryKey: queryKeys.pmAmenities(adminUser.activeCompanyId), queryFn: () => listAmenitiesFn(), enabled: hasClientPermission(adminUser, 'properties.amenity.view') })

  if (detailQ.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-emerald-900/10" />
  const p = detailQ.data
  if (!p) return <div className="text-sm text-red-700">Property not found.</div>

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.pmProperty(id) })

  const handleReview = async (decision: 'APPROVE' | 'REJECT') => {
    try {
      await reviewPmPropertyFn({ data: { id, decision } })
      await refresh()
      toast.success(`Property ${decision.toLowerCase()}d.`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed')
    }
  }

  const handlePublish = async () => {
    try {
      await setPmPropertyPublishFn({ data: { id, isPublished: !p.isPublished } })
      await refresh()
      toast.success(!p.isPublished ? 'Property published.' : 'Property unpublished.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Publish failed')
    }
  }

  const handleArchive = async () => {
    try {
      await archivePmPropertyFn({ data: { id, reason: 'Archived via Property Details' } })
      await refresh()
      toast.success('Property archived.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Archive failed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${p.nameEn} (${p.code})`}
        subtitle={`${p.nameAr} · ${p.propertyType.nameEn} · ${p.branch.nameEn}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Badge>{p.lifecycleStatus}</Badge>
            <Badge variant="outline">{p.approvalStatus}</Badge>
            {p.approvalStatus === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'properties.property.approve') && (
              <>
                <Button size="sm" onClick={() => handleReview('APPROVE')}>Approve</Button>
                <Button size="sm" variant="destructive" onClick={() => handleReview('REJECT')}>Reject</Button>
              </>
            )}
            {p.lifecycleStatus === 'ACTIVE' && p.approvalStatus === 'APPROVED' && hasClientPermission(adminUser, 'properties.property.publish') && (
              <Button size="sm" variant="outline" onClick={handlePublish}>
                {p.isPublished ? 'Unpublish' : 'Publish'}
              </Button>
            )}
            {p.lifecycleStatus !== 'ARCHIVED' && hasClientPermission(adminUser, 'properties.property.archive') && (
              <Button size="sm" variant="outline" onClick={handleArchive}>Archive</Button>
            )}
            <Button size="sm" variant="outline" asChild><Link to="/admin/properties">Back</Link></Button>
          </div>
        }
      />

      <Tabs defaultValue="overview">
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="buildings">Buildings ({p.buildings.length})</TabsTrigger>
          <TabsTrigger value="units">Units ({p.units.length})</TabsTrigger>
          <TabsTrigger value="ownership">Ownership ({p.ownerships.length})</TabsTrigger>
          <TabsTrigger value="agreements">Agreements ({p.agreementScopes.length})</TabsTrigger>
          <TabsTrigger value="classification">Classification</TabsTrigger>
          <TabsTrigger value="features">Features ({p.featureValues.length})</TabsTrigger>
          <TabsTrigger value="amenities">Amenities ({p.amenityAssignments.length})</TabsTrigger>
          <TabsTrigger value="documents">Documents ({p.documents.length})</TabsTrigger>
          <TabsTrigger value="media">Media ({p.media.length})</TabsTrigger>
          <TabsTrigger value="valuations">Valuations ({p.valuations.length})</TabsTrigger>
          <TabsTrigger value="history">History ({p.statusHistory.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="pt-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base">General Details</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-xs text-emerald-900/55">Management Type</span><p className="font-medium">{p.managementType}</p></div>
                <div><span className="text-xs text-emerald-900/55">Land Area</span><p className="font-medium">{p.landAreaSqm ? `${p.landAreaSqm} m²` : '—'}</p></div>
                <div><span className="text-xs text-emerald-900/55">Built-Up Area</span><p className="font-medium">{p.builtUpAreaSqm ? `${p.builtUpAreaSqm} m²` : '—'}</p></div>
                <div><span className="text-xs text-emerald-900/55">Deed #</span><p className="font-medium">{p.deedNumber ?? '—'}</p></div>
                <div><span className="text-xs text-emerald-900/55">Parcel #</span><p className="font-medium">{p.parcelNumber ?? '—'}</p></div>
                <div><span className="text-xs text-emerald-900/55">Year Built</span><p className="font-medium">{p.yearBuilt ?? '—'}</p></div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Location & Listing</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-xs text-emerald-900/55">Country</span><p className="font-medium">{p.country.nameEn}</p></div>
                <div><span className="text-xs text-emerald-900/55">City</span><p className="font-medium">{p.city?.nameEn ?? '—'}</p></div>
                <div><span className="text-xs text-emerald-900/55">District</span><p className="font-medium">{p.district ?? '—'}</p></div>
                <div><span className="text-xs text-emerald-900/55">Published</span><p className="font-medium">{p.isPublished ? 'Yes' : 'No'}</p></div>
                <div><span className="text-xs text-emerald-900/55">Listing Type</span><p className="font-medium">{p.listingType ?? '—'}</p></div>
                <div><span className="text-xs text-emerald-900/55">Asking Price</span><p className="font-medium">{p.askingPrice ? `${p.askingPrice} ${p.currency?.code ?? ''}` : '—'}</p></div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="buildings" className="pt-4">
          <div className="rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Floors</TableHead><TableHead>Units</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {p.buildings.length > 0 ? p.buildings.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono text-xs">{b.code}</TableCell>
                    <TableCell>{b.nameEn}</TableCell>
                    <TableCell>{b._count.floors}</TableCell>
                    <TableCell>{b._count.units}</TableCell>
                    <TableCell><Badge variant="outline">{b.status}</Badge></TableCell>
                  </TableRow>
                )) : <TableRow><TableCell colSpan={5} className="h-20 text-center text-sm text-emerald-900/55">No buildings yet.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
          <div className="mt-3"><Button size="sm" variant="outline" asChild><Link to="/admin/properties/buildings">Manage Buildings</Link></Button></div>
        </TabsContent>

        <TabsContent value="units" className="pt-4">
          <div className="rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Unit #</TableHead><TableHead>Type</TableHead><TableHead>Area</TableHead><TableHead>Availability</TableHead><TableHead>Operational</TableHead></TableRow></TableHeader>
              <TableBody>
                {p.units.length > 0 ? p.units.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-mono text-xs">{u.code}</TableCell>
                    <TableCell>{u.unitNumber}</TableCell>
                    <TableCell className="text-xs">{u.unitType}</TableCell>
                    <TableCell className="text-xs">{u.totalAreaSqm} m²</TableCell>
                    <TableCell><Badge variant="outline">{u.availabilityStatus}</Badge></TableCell>
                    <TableCell><Badge>{u.operationalStatus}</Badge></TableCell>
                  </TableRow>
                )) : <TableRow><TableCell colSpan={6} className="h-20 text-center text-sm text-emerald-900/55">No units yet.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="outline" asChild><Link to="/admin/properties/units">Manage Units</Link></Button>
            <Button size="sm" variant="outline" asChild><Link to="/admin/properties/transformations">Split / Merge</Link></Button>
          </div>
        </TabsContent>

        <TabsContent value="ownership" className="pt-4 space-y-4">
          {hasClientPermission(adminUser, 'properties.owner.manage') && (
            <Card>
              <CardHeader><CardTitle className="text-sm">Assign Owner Share (Total active ≤ 100%)</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap items-end gap-3">
                <div className="min-w-[200px] space-y-1">
                  <Label>Owner</Label>
                  <select className="h-10 w-full rounded-md border px-3 text-sm" value={ownerForm.ownerId} onChange={(e) => setOwnerForm({ ...ownerForm, ownerId: e.target.value })}>
                    <option value="">Select owner…</option>
                    {ownersQ.data?.map((o) => <option key={o.id} value={o.id}>{o.nameEn} ({o.code})</option>)}
                  </select>
                </div>
                <div className="w-28 space-y-1"><Label>Share %</Label><Input type="number" step="0.01" min="0.01" max="100" value={ownerForm.ownershipPercentage} onChange={(e) => setOwnerForm({ ...ownerForm, ownershipPercentage: e.target.value })} /></div>
                <div className="space-y-1"><Label>Effective From</Label><Input type="date" value={ownerForm.effectiveFrom} onChange={(e) => setOwnerForm({ ...ownerForm, effectiveFrom: e.target.value })} /></div>
                <Button
                  size="sm"
                  onClick={async () => {
                    if (!ownerForm.ownerId) return
                    try {
                      await assignPropertyOwnershipFn({ data: { propertyId: id, ownerId: ownerForm.ownerId, ownershipPercentage: Number(ownerForm.ownershipPercentage), effectiveFrom: ownerForm.effectiveFrom } })
                      await refresh()
                      toast.success('Ownership share assigned.')
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Failed to assign owner')
                    }
                  }}
                >Add Share</Button>
              </CardContent>
            </Card>
          )}
          <div className="rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Owner</TableHead><TableHead>Share %</TableHead><TableHead>Effective From</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {p.ownerships.length > 0 ? p.ownerships.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium">{o.owner.nameEn} ({o.owner.code})</TableCell>
                    <TableCell>{o.ownershipPercentage}%</TableCell>
                    <TableCell className="text-xs">{o.effectiveFrom}</TableCell>
                    <TableCell>
                      {hasClientPermission(adminUser, 'properties.owner.manage') && (
                        <Button size="sm" variant="ghost" onClick={async () => { await removePropertyOwnershipFn({ data: { id: o.id } }); await refresh() }}>End</Button>
                      )}
                    </TableCell>
                  </TableRow>
                )) : <TableRow><TableCell colSpan={4} className="h-20 text-center text-sm text-emerald-900/55">No owners assigned yet.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="agreements" className="pt-4">
          <div className="rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Agreement #</TableHead><TableHead>Title</TableHead><TableHead>Status</TableHead><TableHead>Exclusive</TableHead></TableRow></TableHeader>
              <TableBody>
                {p.agreementScopes.length > 0 ? p.agreementScopes.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs">{s.agreement.agreementNumber}</TableCell>
                    <TableCell>{s.agreement.titleEn}</TableCell>
                    <TableCell><Badge variant="outline">{s.agreement.status}</Badge></TableCell>
                    <TableCell>{s.agreement.isExclusive ? 'Yes' : 'No'}</TableCell>
                  </TableRow>
                )) : <TableRow><TableCell colSpan={4} className="h-20 text-center text-sm text-emerald-900/55">No management agreements.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="classification" className="pt-4 space-y-4">
          {hasClientPermission(adminUser, 'properties.classification.manage') && (
            <div className="flex flex-wrap gap-2">
              <select className="h-10 rounded-md border px-3 text-sm" value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)}>
                <option value="">Assign classification…</option>
                {classesQ.data?.map((c) => <option key={c.id} value={c.id}>{c.nameEn} ({c.code})</option>)}
              </select>
              <Button size="sm" onClick={async () => { if (!selectedClassId) return; try { await assignClassificationFn({ data: { propertyId: id, classificationId: selectedClassId } }); setSelectedClassId(''); await refresh(); toast.success('Assigned.') } catch (err) { toast.error(err instanceof Error ? err.message : 'Failed') } }}>Assign</Button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {p.classificationAssignments.map((ca) => (
              <Badge key={ca.id} variant="outline" className="gap-2 py-1">
                {ca.classification.nameEn}
                {hasClientPermission(adminUser, 'properties.classification.manage') && (
                  <button type="button" className="text-red-600" onClick={async () => { await removeClassificationAssignmentFn({ data: { id: ca.id } }); await refresh() }}>×</button>
                )}
              </Badge>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="features" className="pt-4">
          <div className="rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Feature</TableHead><TableHead>Type</TableHead><TableHead>Value</TableHead></TableRow></TableHeader>
              <TableBody>
                {p.featureValues.length > 0 ? p.featureValues.map((fv) => (
                  <TableRow key={fv.id}>
                    <TableCell>{fv.featureDefinition.nameEn}</TableCell>
                    <TableCell className="text-xs">{fv.featureDefinition.dataType}</TableCell>
                    <TableCell className="text-xs font-medium">
                      {fv.valueText ?? (fv.valueNumber !== null ? String(fv.valueNumber) : null) ?? (fv.valueBoolean !== null ? String(fv.valueBoolean) : null) ?? (fv.valueDate ?? '—')}
                    </TableCell>
                  </TableRow>
                )) : <TableRow><TableCell colSpan={3} className="h-20 text-center text-sm text-emerald-900/55">No features assigned.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="amenities" className="pt-4 space-y-4">
          {hasClientPermission(adminUser, 'properties.amenity.manage') && (
            <div className="flex flex-wrap gap-2">
              <select className="h-10 rounded-md border px-3 text-sm" value={selectedAmenityId} onChange={(e) => setSelectedAmenityId(e.target.value)}>
                <option value="">Assign amenity…</option>
                {amenitiesQ.data?.definitions.map((a) => <option key={a.id} value={a.id}>{a.nameEn} ({a.category.nameEn})</option>)}
              </select>
              <Button size="sm" onClick={async () => { if (!selectedAmenityId) return; try { await assignAmenityFn({ data: { amenityId: selectedAmenityId, targetType: 'PROPERTY', targetId: id } }); setSelectedAmenityId(''); await refresh(); toast.success('Assigned.') } catch (err) { toast.error(err instanceof Error ? err.message : 'Failed') } }}>Assign</Button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {p.amenityAssignments.map((aa) => (
              <Badge key={aa.id} variant="outline" className="gap-2 py-1">
                {aa.amenity.nameEn}
                {hasClientPermission(adminUser, 'properties.amenity.manage') && (
                  <button type="button" className="text-red-600" onClick={async () => { await removeAmenityAssignmentFn({ data: { id: aa.id } }); await refresh() }}>×</button>
                )}
              </Badge>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="documents" className="pt-4">
          <div className="rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Type</TableHead><TableHead>Expiry</TableHead><TableHead>Verification</TableHead><TableHead>Approval</TableHead></TableRow></TableHeader>
              <TableBody>
                {p.documents.length > 0 ? p.documents.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell className="font-medium">{doc.titleEn}</TableCell>
                    <TableCell className="text-xs">{doc.documentType.nameEn}</TableCell>
                    <TableCell className="text-xs">{doc.expiryDate ?? '—'}</TableCell>
                    <TableCell><Badge variant="outline">{doc.verificationStatus}</Badge></TableCell>
                    <TableCell><Badge variant="outline">{doc.approvalStatus}</Badge></TableCell>
                  </TableRow>
                )) : <TableRow><TableCell colSpan={5} className="h-20 text-center text-sm text-emerald-900/55">No documents uploaded.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
          <div className="mt-3"><Button size="sm" variant="outline" asChild><Link to="/admin/properties/documents">Open Documents Center</Link></Button></div>
        </TabsContent>

        <TabsContent value="media" className="pt-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {p.media.length > 0 ? p.media.map((m) => (
              <Card key={m.id}>
                <CardContent className="space-y-2 pt-4 text-xs">
                  <div className="flex justify-between"><Badge variant="outline">{m.mediaType}</Badge>{m.isPrimary && <Badge>Primary</Badge>}</div>
                  <p className="font-medium">{m.titleEn ?? m.id}</p>
                  <p className="text-emerald-900/55">{m.visibility} · {m.approvalStatus} · {m.isPublished ? 'Published' : 'Draft'}</p>
                </CardContent>
              </Card>
            )) : <p className="text-sm text-emerald-900/55">No media uploaded.</p>}
          </div>
        </TabsContent>

        <TabsContent value="valuations" className="pt-4">
          <div className="rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Amount</TableHead><TableHead>Method</TableHead><TableHead>Purpose</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {p.valuations.length > 0 ? p.valuations.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="text-xs">{v.valuationDate}</TableCell>
                    <TableCell className="font-medium">{v.valuationAmount.toLocaleString()} {v.currency.code}</TableCell>
                    <TableCell className="text-xs">{v.method}</TableCell>
                    <TableCell className="text-xs">{v.purpose}</TableCell>
                    <TableCell><Badge variant="outline">{v.approvalStatus}</Badge></TableCell>
                  </TableRow>
                )) : <TableRow><TableCell colSpan={5} className="h-20 text-center text-sm text-emerald-900/55">No valuations recorded.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="history" className="pt-4">
          <div className="rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Lifecycle</TableHead><TableHead>Approval</TableHead><TableHead>By</TableHead><TableHead>Reason</TableHead></TableRow></TableHeader>
              <TableBody>
                {p.statusHistory.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="text-xs">{new Date(h.changedAt).toLocaleString()}</TableCell>
                    <TableCell className="text-xs">{h.previousLifecycleStatus ?? '—'} → {h.newLifecycleStatus}</TableCell>
                    <TableCell className="text-xs">{h.previousApprovalStatus ?? '—'} → {h.newApprovalStatus ?? '—'}</TableCell>
                    <TableCell className="text-xs">{h.changedBy?.displayName ?? 'system'}</TableCell>
                    <TableCell className="text-xs">{h.reason ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
