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
import { createFloorFn, listBuildingsFn, listFloorsFn } from '@/modules/properties/interface/pm-structure-fns'

export const Route = createFileRoute('/admin/properties/floors')({
  component: FloorsPage,
})

function FloorsPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ buildingId: '', floorNumber: '1', code: 'F1', nameEn: 'Floor 1', nameAr: 'الطابق 1', floorType: 'REGULAR' as 'BASEMENT' | 'GROUND' | 'MEZZANINE' | 'REGULAR' | 'ROOF' | 'PENTHOUSE', totalAreaSqm: '' })

  const floorsQ = useQuery({ queryKey: queryKeys.pmFloors(adminUser.activeCompanyId), queryFn: () => listFloorsFn({ data: {} }) })
  const bldQ = useQuery({ queryKey: queryKeys.pmBuildings(adminUser.activeCompanyId), queryFn: () => listBuildingsFn({ data: {} }) })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createFloorFn({
        data: {
          buildingId: form.buildingId,
          floorNumber: Number(form.floorNumber),
          code: form.code,
          nameEn: form.nameEn,
          nameAr: form.nameAr,
          floorType: form.floorType,
          totalAreaSqm: form.totalAreaSqm ? Number(form.totalAreaSqm) : null,
        },
      })
      await queryClient.invalidateQueries({ queryKey: ['pm'] })
      setOpen(false)
      toast.success('Floor created.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create floor')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Building Floors"
        subtitle="Basement, ground, mezzanine, regular, roof, and penthouse floors with duplicate prevention."
        actions={
          hasClientPermission(adminUser, 'properties.floor.manage') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />Add Floor</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Create Floor</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Building *</Label>
                    <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.buildingId} onChange={(e) => setForm({ ...form, buildingId: e.target.value })}>
                      <option value="">Select building…</option>
                      {bldQ.data?.map((b) => <option key={b.id} value={b.id}>{b.property.code} / {b.code} — {b.nameEn}</option>)}
                    </select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label>Floor # *</Label><Input type="number" required value={form.floorNumber} onChange={(e) => setForm({ ...form, floorNumber: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Code *</Label><Input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></div>
                    <div className="space-y-1"><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
                    <div className="space-y-1">
                      <Label>Floor Type</Label>
                      <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.floorType} onChange={(e) => setForm({ ...form, floorType: e.target.value as typeof form.floorType })}>
                        {['BASEMENT', 'GROUND', 'MEZZANINE', 'REGULAR', 'ROOF', 'PENTHOUSE'].map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1"><Label>Total Area (m²)</Label><Input type="number" step="0.01" min="0.01" value={form.totalAreaSqm} onChange={(e) => setForm({ ...form, totalAreaSqm: e.target.value })} /></div>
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
          <TableHeader><TableRow><TableHead>Property / Building</TableHead><TableHead>#</TableHead><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Units</TableHead></TableRow></TableHeader>
          <TableBody>
            {(floorsQ.data ?? []).length > 0 ? floorsQ.data?.map((f) => (
              <TableRow key={f.id}>
                <TableCell className="text-xs">{f.building.property.code} / {f.building.code}</TableCell>
                <TableCell className="font-mono text-xs">{f.floorNumber}</TableCell>
                <TableCell className="font-mono text-xs">{f.code}</TableCell>
                <TableCell className="font-medium">{f.nameEn}</TableCell>
                <TableCell><Badge variant="outline">{f.floorType}</Badge></TableCell>
                <TableCell className="text-xs">{f._count.units}</TableCell>
              </TableRow>
            )) : <TableRow><TableCell colSpan={6} className="h-24 text-center text-sm text-emerald-900/55">No floors yet.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
