import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Layers } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { EmptyState } from '@/components/ui/empty-state'
import { queryKeys } from '@/core/query/query-keys'
import { createDepartmentFn, listBranchesFn, listDepartmentsFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/departments/')({
  component: DepartmentsPage,
})

function DepartmentsPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ code: '', nameEn: '', nameAr: '', parentDepartmentId: '', branchId: '', description: '' })

  const query = useQuery({
    queryKey: queryKeys.departments(adminUser.activeCompanyId),
    queryFn: () => listDepartmentsFn({ data: {} }),
  })
  const branches = useQuery({
    queryKey: queryKeys.branches(adminUser.activeCompanyId),
    queryFn: () => listBranchesFn({ data: {} }),
  })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createDepartmentFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['org', 'departments'] })
      setOpen(false)
      setForm({ code: '', nameEn: '', nameAr: '', parentDepartmentId: '', branchId: '', description: '' })
      toast.success('Department created')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create department')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments & Hierarchy"
        subtitle="Tree-structured organizational departments with circular-reference protection."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />Create Department</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create Department</DialogTitle></DialogHeader>
              <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5"><Label>Code *</Label><Input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></div>
                <div className="space-y-1.5">
                  <Label>Parent Department</Label>
                  <select className="h-10 w-full rounded-md border border-emerald-900/20 px-3 text-sm" value={form.parentDepartmentId} onChange={(e) => setForm({ ...form, parentDepartmentId: e.target.value })}>
                    <option value="">None (Root)</option>
                    {query.data?.map((d) => <option key={d.id} value={d.id}>{'— '.repeat(d.depth)}{d.nameEn}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5"><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
                <div className="space-y-1.5"><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Branch Scope (leave empty for company-wide)</Label>
                  <select className="h-10 w-full rounded-md border border-emerald-900/20 px-3 text-sm" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                    <option value="">Company-wide</option>
                    {branches.data?.map((b) => <option key={b.id} value={b.id}>{b.nameEn}</option>)}
                  </select>
                </div>
                <DialogFooter className="col-span-full">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button type="submit">Create</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {query.data?.length ? (
        <div className="rounded-xl border border-emerald-900/10 bg-white divide-y divide-emerald-900/10">
          {query.data.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-3" style={{ paddingInlineStart: `${16 + d.depth * 24}px` }}>
              <div className="flex items-center gap-3">
                <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">{d.code}</span>
                <div>
                  <p className="text-sm font-medium text-emerald-950">{d.nameEn} <span className="text-xs font-normal text-emerald-900/55">({d.nameAr})</span></p>
                  <p className="text-xs text-emerald-900/60">
                    {d.branch ? `Branch: ${d.branch.nameEn}` : 'Company-wide'}
                    {d.manager ? ` · Manager: ${d.manager.fullNameEn}` : ''}
                    {` · ${d._count.primaryEmployees} employees`}
                  </p>
                </div>
              </div>
              <StatusBadge status={d.status} />
            </div>
          ))}
        </div>
      ) : (
        <EmptyState icon={<Layers className="h-5 w-5" />} title="No departments yet" description="Build your company hierarchy (e.g. Sales → Residential Sales, Property Mgmt → Maintenance)." />
      )}
    </div>
  )
}
