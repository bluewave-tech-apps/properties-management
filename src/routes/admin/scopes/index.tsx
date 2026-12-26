import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Layers } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { queryKeys } from '@/core/query/query-keys'
import { createDataScopeFn, listDataScopesFn } from '@/modules/data-scopes/interface/server-fns'
import { listBranchesFn, listDepartmentsFn, listTeamsFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/scopes/')({
  component: DataScopesPage,
})

function DataScopesPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<{
    scopeType:
      | 'COMPANY'
      | 'BRANCH'
      | 'DEPARTMENT'
      | 'TEAM'
      | 'OWN_RECORDS'
      | 'ASSIGNED_RECORDS'
      | 'SPECIFIC_PROPERTIES'
      | 'SPECIFIC_UNITS'
    nameEn: string
    nameAr: string
    branchId: string
    departmentId: string
    teamId: string
    propertyId: string
    unitId: string
    includeChildren: boolean
  }>({
    scopeType: 'BRANCH',
    nameEn: '',
    nameAr: '',
    branchId: '',
    departmentId: '',
    teamId: '',
    propertyId: '',
    unitId: '',
    includeChildren: true,
  })

  const scopesQ = useQuery({ queryKey: queryKeys.dataScopes(adminUser.activeCompanyId), queryFn: () => listDataScopesFn() })
  const branchesQ = useQuery({ queryKey: queryKeys.branches(adminUser.activeCompanyId), queryFn: () => listBranchesFn({ data: {} }) })
  const deptsQ = useQuery({ queryKey: queryKeys.departments(adminUser.activeCompanyId), queryFn: () => listDepartmentsFn({ data: {} }) })
  const teamsQ = useQuery({ queryKey: queryKeys.teams(adminUser.activeCompanyId), queryFn: () => listTeamsFn({ data: {} }) })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createDataScopeFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['scopes'] })
      setOpen(false)
      setForm({ scopeType: 'BRANCH', nameEn: '', nameAr: '', branchId: '', departmentId: '', teamId: '', propertyId: '', unitId: '', includeChildren: true })
      toast.success('Data scope created')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create data scope')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Scopes"
        subtitle="Control which records users can access: Platform, Company, Branch, Department, Team, Own, Assigned, or specific Properties/Units."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />Create Scope</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create Data Scope</DialogTitle></DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Scope Type</Label>
                  <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.scopeType} onChange={(e) => setForm({ ...form, scopeType: e.target.value as typeof form.scopeType })}>
                    {['COMPANY', 'BRANCH', 'DEPARTMENT', 'TEAM', 'OWN_RECORDS', 'ASSIGNED_RECORDS', 'SPECIFIC_PROPERTIES', 'SPECIFIC_UNITS'].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5"><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
                  <div className="space-y-1.5"><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
                </div>
                {form.scopeType === 'BRANCH' && (
                  <div className="space-y-1.5"><Label>Branch *</Label><select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}><option value="">Select…</option>{branchesQ.data?.map((b) => <option key={b.id} value={b.id}>{b.nameEn}</option>)}</select></div>
                )}
                {form.scopeType === 'DEPARTMENT' && (
                  <div className="space-y-1.5"><Label>Department *</Label><select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}><option value="">Select…</option>{deptsQ.data?.map((d) => <option key={d.id} value={d.id}>{d.nameEn}</option>)}</select></div>
                )}
                {form.scopeType === 'TEAM' && (
                  <div className="space-y-1.5"><Label>Team *</Label><select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.teamId} onChange={(e) => setForm({ ...form, teamId: e.target.value })}><option value="">Select…</option>{teamsQ.data?.map((t) => <option key={t.id} value={t.id}>{t.nameEn}</option>)}</select></div>
                )}
                {['SPECIFIC_PROPERTIES', 'SPECIFIC_UNITS'].includes(form.scopeType) && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5"><Label>Property ID *</Label><Input required value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value })} /></div>
                    {form.scopeType === 'SPECIFIC_UNITS' && <div className="space-y-1.5"><Label>Unit ID *</Label><Input required value={form.unitId} onChange={(e) => setForm({ ...form, unitId: e.target.value })} /></div>}
                  </div>
                )}
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <Label>Inherit to child departments / descendants</Label>
                  <Switch checked={form.includeChildren} onCheckedChange={(v) => setForm({ ...form, includeChildren: v })} />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button type="submit">Create Scope</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {scopesQ.data?.length ? (
        <div className="rounded-xl border border-emerald-900/10 bg-white">
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Target</TableHead><TableHead>Inherit Children</TableHead><TableHead>Bindings</TableHead></TableRow></TableHeader>
            <TableBody>
              {scopesQ.data.map((s) => (
                <TableRow key={s.id}>
                  <TableCell><div className="font-medium">{s.nameEn}</div><div className="text-xs text-emerald-900/60">{s.nameAr}</div></TableCell>
                  <TableCell><Badge variant="outline">{s.scopeType}</Badge></TableCell>
                  <TableCell className="text-xs">{s.branch?.nameEn ?? s.department?.nameEn ?? s.team?.nameEn ?? s.propertyId ?? '—'}</TableCell>
                  <TableCell className="text-xs">{s.includeChildren ? 'Yes' : 'No'}</TableCell>
                  <TableCell className="text-xs">{s._count.roleAssignments}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState icon={<Layers className="h-5 w-5" />} title="No data scopes defined yet" />
      )}
    </div>
  )
}
