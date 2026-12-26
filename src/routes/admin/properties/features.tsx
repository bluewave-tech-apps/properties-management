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
import { createFeatureDefinitionFn, listFeatureDefinitionsFn } from '@/modules/properties/interface/pm-catalog-fns'

export const Route = createFileRoute('/admin/properties/features')({
  component: FeaturesPage,
})

function FeaturesPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    categoryEn: 'Specifications',
    categoryAr: 'المواصفات',
    code: '',
    nameEn: '',
    nameAr: '',
    dataType: 'TEXT' as 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'DATE',
    unitLabel: '',
  })

  const listQ = useQuery({ queryKey: queryKeys.pmFeatures(adminUser.activeCompanyId), queryFn: () => listFeatureDefinitionsFn() })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createFeatureDefinitionFn({ data: { ...form, unitLabel: form.unitLabel || null, applicableTargets: ['PROPERTY', 'BUILDING', 'UNIT'] } })
      await queryClient.invalidateQueries({ queryKey: ['pm', 'features'] })
      setOpen(false)
      setForm({ ...form, code: '', nameEn: '', nameAr: '', unitLabel: '' })
      toast.success('Feature definition created.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Property Feature Definitions"
        subtitle="Strongly-typed attributes (TEXT, NUMBER, BOOLEAN, DATE) enforced by PostgreSQL triggers."
        actions={
          hasClientPermission(adminUser, 'properties.feature.manage') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />Add Feature</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Create Feature Definition</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label>Code *</Label><Input required placeholder="balcony_area" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })} /></div>
                    <div className="space-y-1">
                      <Label>Data Type</Label>
                      <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.dataType} onChange={(e) => setForm({ ...form, dataType: e.target.value as typeof form.dataType })}>
                        <option value="TEXT">TEXT</option>
                        <option value="NUMBER">NUMBER</option>
                        <option value="BOOLEAN">BOOLEAN</option>
                        <option value="DATE">DATE</option>
                      </select>
                    </div>
                    <div className="space-y-1"><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Category (EN)</Label><Input required value={form.categoryEn} onChange={(e) => setForm({ ...form, categoryEn: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Unit Label (optional)</Label><Input placeholder="m², kW" value={form.unitLabel} onChange={(e) => setForm({ ...form, unitLabel: e.target.value })} /></div>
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
          <TableHeader><TableRow><TableHead>Feature</TableHead><TableHead>Category</TableHead><TableHead>Type</TableHead><TableHead>Unit</TableHead><TableHead>Targets</TableHead><TableHead>Scope</TableHead></TableRow></TableHeader>
          <TableBody>
            {listQ.data?.map((f) => (
              <TableRow key={f.id}>
                <TableCell><p className="font-medium">{f.nameEn}</p><p className="font-mono text-[11px] text-emerald-700">{f.code}</p></TableCell>
                <TableCell className="text-xs">{f.categoryEn}</TableCell>
                <TableCell><Badge variant="outline">{f.dataType}</Badge></TableCell>
                <TableCell className="text-xs">{f.unitLabel ?? '—'}</TableCell>
                <TableCell className="text-xs">{f.applicableTargets.join(', ')}</TableCell>
                <TableCell><Badge variant="outline">{f.companyId ? 'Company' : 'Global'}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
