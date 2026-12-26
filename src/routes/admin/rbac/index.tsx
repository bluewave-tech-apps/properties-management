import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { PageHeader } from '@/components/ui/page-header'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { queryKeys } from '@/core/query/query-keys'
import { createRoleFn, listRolesFn } from '@/modules/rbac/interface/server-fns'

export const Route = createFileRoute('/admin/rbac/')({
  component: RbacRolesPage,
})

function RbacRolesPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ code: '', nameEn: '', nameAr: '', scopeType: 'COMPANY' as 'COMPANY' | 'PLATFORM', hierarchyRank: 60 })

  const rolesQ = useQuery({ queryKey: queryKeys.roles(adminUser.activeCompanyId), queryFn: () => listRolesFn({ data: {} }) })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createRoleFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['rbac'] })
      setOpen(false)
      setForm({ code: '', nameEn: '', nameAr: '', scopeType: 'COMPANY', hierarchyRank: 60 })
      toast.success('Role created')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create role')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions Matrix"
        subtitle="Platform roles and company-scoped custom/template roles with hierarchy anti-escalation."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />Create Role</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create Custom Role</DialogTitle></DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1.5"><Label>Role Code *</Label><Input required placeholder="regional_sales_lead" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })} /></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5"><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
                  <div className="space-y-1.5"><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Scope</Label>
                    <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.scopeType} onChange={(e) => setForm({ ...form, scopeType: e.target.value as 'COMPANY' | 'PLATFORM' })}>
                      <option value="COMPANY">Company</option>
                      {adminUser.isPlatformSuperAdmin && <option value="PLATFORM">Platform</option>}
                    </select>
                  </div>
                  <div className="space-y-1.5"><Label>Hierarchy Rank (higher = less privilege)</Label><Input type="number" min={0} max={100} value={form.hierarchyRank} onChange={(e) => setForm({ ...form, hierarchyRank: Number(e.target.value) })} /></div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button type="submit">Create Role</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader><TableRow><TableHead>Role</TableHead><TableHead>Scope</TableHead><TableHead>Rank</TableHead><TableHead>Permissions</TableHead><TableHead>Assigned Users</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {rolesQ.data?.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-700" />
                    <div>
                      <p className="font-medium text-emerald-950">{r.nameEn} {r.isSystemTemplate && <Badge variant="outline" className="ms-1 text-[10px]">System</Badge>}</p>
                      <p className="font-mono text-[11px] text-emerald-900/55">{r.code}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell><Badge variant={r.scopeType === 'PLATFORM' ? 'default' : 'outline'}>{r.scopeType}</Badge></TableCell>
                <TableCell className="text-xs">{r.hierarchyRank}</TableCell>
                <TableCell className="text-xs font-medium">{r._count.rolePermissions}</TableCell>
                <TableCell className="text-xs">{r._count.roleAssignments}</TableCell>
                <TableCell>
                  <Link to="/admin/rbac/roles/$id" params={{ id: r.id }} className="text-xs font-medium text-emerald-700 hover:underline">
                    Open Matrix
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
