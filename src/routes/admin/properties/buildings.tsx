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
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { archiveBuildingFn, createBuildingFn, listBuildingsFn } from '@/modules/properties/interface/pm-structure-fns'

export const Route = createFileRoute('/admin/properties/buildings')({
  component: BuildingsPage,
})

function BuildingsPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ propertyId: '', nameEn: '', nameAr: '', totalAreaSqm: '', floorsCount: '0' })

  const bldQ = useQuery({ queryKey: queryKeys.pmBuildings(adminUser.activeCompanyId), queryFn: () => listBuildingsFn({ data: {} }) })
  const propsQ = useQuery({ queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, { pageSize: 100 }), queryFn: () => listPmPropertiesFn({ data: { pageSize: 100 } }) })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createBuildingFn({
        data: {
          propertyId: form.propertyId,
          nameEn: form.nameEn,
          nameAr: form.nameAr,
          totalAreaSqm: form.totalAreaSqm ? Number(form.totalAreaSqm) : null,
          floorsCount: Number(form.floorsCount || 0),
        },
      })
      await queryClient.invalidateQueries({ queryKey: ['pm'] })
      setOpen(false)
      setForm({ propertyId: '', nameEn: '', nameAr: '', totalAreaSqm: '', floorsCount: '0' })
      toast.success('Building created.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create building')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Buildings"
        subtitle="Manage buildings under properties enforcing property-type structural rules."
        actions={
          hasClientPermission(adminUser, 'properties.building.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />Add Building</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Create Building</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Parent Property *</Label>
                    <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value })}>
                      <option value="">Select property…</option>
                      {propsQ.data?.items.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.nameEn}</option>)}
                    </select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Total Area (m²)</Label><Input type="number" step="0.01" min="0.01" value={form.totalAreaSqm} onChange={(e) => setForm({ ...form, totalAreaSqm: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Planned Floors</Label><Input type="number" min={0} value={form.floorsCount} onChange={(e) => setForm({ ...form, floorsCount: e.target.value })} /></div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit">Create</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Building</TableHead><TableHead>Property</TableHead><TableHead>Floors</TableHead><TableHead>Units</TableHead><TableHead>Area</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {(bldQ.data ?? []).length > 0 ? bldQ.data?.map((b) => (
              <TableRow key={b.id}>
                <TableCell className="font-mono text-xs">{b.code}</TableCell>
                <TableCell className="font-medium">{b.nameEn}</TableCell>
                <TableCell className="text-xs">{b.property.code} — {b.property.nameEn}</TableCell>
                <TableCell className="text-xs">{b._count.floors}</TableCell>
                <TableCell className="text-xs">{b._count.units}</TableCell>
                <TableCell className="text-xs">{b.totalAreaSqm ? `${b.totalAreaSqm} m²` : '—'}</TableCell>
                <TableCell><Badge variant="outline">{b.status}</Badge></TableCell>
                <TableCell>
                  {b.status !== 'ARCHIVED' && hasClientPermission(adminUser, 'properties.building.archive') && (
                    <Button size="sm" variant="ghost" onClick={async () => { await archiveBuildingFn({ data: { id: b.id, reason: 'Archived via Buildings list' } }); await queryClient.invalidateQueries({ queryKey: ['pm'] }); toast.success('Archived.') }}>Archive</Button>
                  )}
                </TableCell>
              </TableRow>
            )) : <TableRow><TableCell colSpan={8} className="h-24 text-center text-sm text-emerald-900/55">No buildings yet.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
