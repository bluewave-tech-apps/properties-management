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
import { createClassificationFn, listClassificationsFn } from '@/modules/properties/interface/pm-catalog-fns'

export const Route = createFileRoute('/admin/properties/classifications')({
  component: ClassificationsPage,
})

function ClassificationsPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ parentId: '', code: '', nameEn: '', nameAr: '' })

  const listQ = useQuery({ queryKey: queryKeys.pmClassifications(adminUser.activeCompanyId), queryFn: () => listClassificationsFn() })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createClassificationFn({ data: { parentId: form.parentId || null, code: form.code, nameEn: form.nameEn, nameAr: form.nameAr } })
      await queryClient.invalidateQueries({ queryKey: ['pm', 'classifications'] })
      setOpen(false)
      setForm({ parentId: '', code: '', nameEn: '', nameAr: '' })
      toast.success('Classification created.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Property Classifications"
        subtitle="Global base and company-specific hierarchical classification trees."
        actions={
          hasClientPermission(adminUser, 'properties.classification.manage') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />Add Classification</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Create Classification</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Parent (optional)</Label>
                    <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
                      <option value="">Root node</option>
                      {listQ.data?.map((c) => <option key={c.id} value={c.id}>{'— '.repeat(c.depth)}{c.nameEn}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1"><Label>Code *</Label><Input required placeholder="waterfront" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })} /></div>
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
          <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead>Depth</TableHead><TableHead>Scope</TableHead></TableRow></TableHeader>
          <TableBody>
            {listQ.data?.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{'— '.repeat(c.depth)}{c.nameEn} <span className="text-xs text-emerald-900/55">({c.nameAr})</span></TableCell>
                <TableCell className="font-mono text-xs">{c.code}</TableCell>
                <TableCell className="text-xs">{c.depth}</TableCell>
                <TableCell><Badge variant="outline">{c.companyId ? 'Company' : 'Global'}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
