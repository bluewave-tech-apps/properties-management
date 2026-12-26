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
import {
  changeUnitStatusFn,
  createUnitFn,
  listBuildingsFn,
  listFloorsFn,
  listUnitsFn,
} from '@/modules/properties/interface/pm-structure-fns'

export const Route = createFileRoute('/admin/properties/units')({
  component: UnitsPage,
})

function UnitsPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [filterAvail, setFilterAvail] = useState('')
  const [filterOp, setFilterOp] = useState('')
  const [q, setQ] = useState('')
  const [form, setForm] = useState({
    propertyId: '',
    buildingId: '',
    floorId: '',
    unitNumber: '',
    nameEn: '',
    nameAr: '',
    unitType: 'APARTMENT' as 'APARTMENT' | 'VILLA' | 'OFFICE' | 'SHOP' | 'WAREHOUSE' | 'STUDIO' | 'PENTHOUSE' | 'LAND_PLOT' | 'PARKING' | 'OTHER',
    totalAreaSqm: '120',
    netAreaSqm: '105',
    bedrooms: '',
    bathrooms: '',
  })

  const unitsQ = useQuery({
    queryKey: queryKeys.pmUnits(adminUser.activeCompanyId, { q, filterAvail, filterOp }),
    queryFn: () =>
      listUnitsFn({
        data: {
          q: q || undefined,
          availabilityStatus: (filterAvail || undefined) as never,
          operationalStatus: (filterOp || undefined) as never,
        },
      }),
  })
  const propsQ = useQuery({ queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, { pageSize: 100 }), queryFn: () => listPmPropertiesFn({ data: { pageSize: 100 } }) })
  const bldQ = useQuery({ queryKey: queryKeys.pmBuildings(adminUser.activeCompanyId, form.propertyId || null), queryFn: () => listBuildingsFn({ data: form.propertyId ? { propertyId: form.propertyId } : {} }), enabled: open })
  const flrQ = useQuery({ queryKey: queryKeys.pmFloors(adminUser.activeCompanyId, form.buildingId || null), queryFn: () => listFloorsFn({ data: form.buildingId ? { buildingId: form.buildingId } : {} }), enabled: open && Boolean(form.buildingId) })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createUnitFn({
        data: {
          propertyId: form.propertyId,
          buildingId: form.buildingId || null,
          floorId: form.floorId || null,
          unitNumber: form.unitNumber,
          nameEn: form.nameEn,
          nameAr: form.nameAr,
          unitType: form.unitType,
          totalAreaSqm: Number(form.totalAreaSqm),
          netAreaSqm: Number(form.netAreaSqm),
          bedrooms: form.bedrooms ? Number(form.bedrooms) : null,
          bathrooms: form.bathrooms ? Number(form.bathrooms) : null,
        },
      })
      await queryClient.invalidateQueries({ queryKey: ['pm'] })
      setOpen(false)
      toast.success('Unit created.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create unit')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Units"
        subtitle="Manage direct and building/floor units with 4 independent status dimensions."
        actions={
          hasClientPermission(adminUser, 'properties.unit.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />Add Unit</Button></DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>Create Unit</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1 sm:col-span-2">
                      <Label>Property *</Label>
                      <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value, buildingId: '', floorId: '' })}>
                        <option value="">Select property…</option>
                        {propsQ.data?.items.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.nameEn}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Building (optional)</Label>
                      <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.buildingId} onChange={(e) => setForm({ ...form, buildingId: e.target.value, floorId: '' })}>
                        <option value="">Direct Unit</option>
                        {bldQ.data?.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.nameEn}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Floor (optional)</Label>
                      <select disabled={!form.buildingId} className="h-10 w-full rounded-md border px-3 text-sm" value={form.floorId} onChange={(e) => setForm({ ...form, floorId: e.target.value })}>
                        <option value="">None</option>
                        {flrQ.data?.map((f) => <option key={f.id} value={f.id}>{f.code} — {f.nameEn}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1"><Label>Unit # *</Label><Input required value={form.unitNumber} onChange={(e) => setForm({ ...form, unitNumber: e.target.value })} /></div>
                    <div className="space-y-1">
                      <Label>Unit Type</Label>
                      <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.unitType} onChange={(e) => setForm({ ...form, unitType: e.target.value as typeof form.unitType })}>
                        {['APARTMENT', 'VILLA', 'OFFICE', 'SHOP', 'WAREHOUSE', 'STUDIO', 'PENTHOUSE', 'LAND_PLOT', 'PARKING', 'OTHER'].map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1"><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Total Area (m²) *</Label><Input type="number" step="0.01" required value={form.totalAreaSqm} onChange={(e) => setForm({ ...form, totalAreaSqm: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Net Area (m²) *</Label><Input type="number" step="0.01" required value={form.netAreaSqm} onChange={(e) => setForm({ ...form, netAreaSqm: e.target.value })} /></div>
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

      <div className="flex flex-wrap gap-3 rounded-xl border border-emerald-900/10 bg-white p-4">
        <Input placeholder="Search unit code/number…" className="max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="h-10 rounded-md border px-3 text-sm" value={filterAvail} onChange={(e) => setFilterAvail(e.target.value)}>
          <option value="">Any Availability</option>
          {['AVAILABLE', 'RESERVED', 'OCCUPIED', 'RENTED', 'SOLD', 'OFF_MARKET', 'BLOCKED'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="h-10 rounded-md border px-3 text-sm" value={filterOp} onChange={(e) => setFilterOp(e.target.value)}>
          <option value="">Any Operational</option>
          {['ACTIVE', 'INACTIVE', 'UNDER_MAINTENANCE', 'TRANSFORMED', 'ARCHIVED'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Unit</TableHead><TableHead>Property / Bld / Floor</TableHead><TableHead>Area</TableHead><TableHead>Physical</TableHead><TableHead>Operational</TableHead><TableHead>Legal</TableHead><TableHead>Availability</TableHead></TableRow></TableHeader>
          <TableBody>
            {(unitsQ.data?.items ?? []).length > 0 ? unitsQ.data?.items.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-mono text-xs">{u.code}</TableCell>
                <TableCell><p className="font-medium">{u.unitNumber}</p><p className="text-xs text-emerald-900/55">{u.unitType}</p></TableCell>
                <TableCell className="text-xs">{u.property.code}{u.building ? ` / ${u.building.code}` : ''}{u.floor ? ` / ${u.floor.code}` : ''}</TableCell>
                <TableCell className="text-xs">{u.totalAreaSqm} m² ({u.netAreaSqm} net)</TableCell>
                <TableCell><Badge variant="outline" className="text-[10px]">{u.physicalCondition}</Badge></TableCell>
                <TableCell><Badge className="text-[10px]">{u.operationalStatus}</Badge></TableCell>
                <TableCell><Badge variant={u.legalStatus === 'CLEAR' ? 'outline' : 'destructive'} className="text-[10px]">{u.legalStatus}</Badge></TableCell>
                <TableCell>
                  {hasClientPermission(adminUser, 'properties.unit.change_status') && u.operationalStatus === 'ACTIVE' ? (
                    <select
                      className="h-7 rounded border px-1.5 text-[11px]"
                      value={u.availabilityStatus}
                      onChange={async (e) => {
                        try {
                          await changeUnitStatusFn({ data: { id: u.id, dimension: 'AVAILABILITY', value: e.target.value, reason: 'Updated from Units table' } })
                          await queryClient.invalidateQueries({ queryKey: ['pm'] })
                          toast.success('Availability updated.')
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : 'Failed')
                        }
                      }}
                    >
                      {['AVAILABLE', 'RESERVED', 'OCCUPIED', 'RENTED', 'SOLD', 'OFF_MARKET', 'BLOCKED'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  ) : (
                    <Badge variant="outline" className="text-[10px]">{u.availabilityStatus}</Badge>
                  )}
                </TableCell>
              </TableRow>
            )) : <TableRow><TableCell colSpan={8} className="h-24 text-center text-sm text-emerald-900/55">No units found.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
