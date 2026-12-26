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
import { createAmenityDefinitionFn, listAmenitiesFn } from '@/modules/properties/interface/pm-catalog-fns'

export const Route = createFileRoute('/admin/properties/amenities')({
  component: AmenitiesPage,
})

function AmenitiesPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ categoryId: '', code: '', nameEn: '', nameAr: '' })

  const listQ = useQuery({ queryKey: queryKeys.pmAmenities(adminUser.activeCompanyId), queryFn: () => listAmenitiesFn() })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createAmenityDefinitionFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['pm', 'amenities'] })
      setOpen(false)
      setForm({ categoryId: '', code: '', nameEn: '', nameAr: '' })
      toast.success('Amenity added.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Amenities Catalog"
        subtitle="Global and company facilities assignable to properties, buildings, and units."
        actions={
          hasClientPermission(adminUser, 'properties.amenity.manage') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />Add Amenity</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Create Amenity</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Category *</Label>
                    <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                      <option value="">Select category…</option>
                      {listQ.data?.categories.map((c) => <option key={c.id} value={c.id}>{c.nameEn}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1"><Label>Code *</Label><Input required placeholder="rooftop_lounge" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })} /></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
                  </div>
                  <DialogFooter><Button type="submit">Create</Button></DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />
      <div className="rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader><TableRow><TableHead>Amenity</TableHead><TableHead>Category</TableHead><TableHead>Code</TableHead><TableHead>Scope</TableHead></TableRow></TableHeader>
          <TableBody>
            {listQ.data?.definitions.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="font-medium">{a.nameEn} <span className="text-xs text-emerald-900/55">({a.nameAr})</span></TableCell>
                <TableCell className="text-xs">{a.category.nameEn}</TableCell>
                <TableCell className="font-mono text-xs">{a.code}</TableCell>
                <TableCell><Badge variant="outline">{a.companyId ? 'Company' : 'Global'}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
