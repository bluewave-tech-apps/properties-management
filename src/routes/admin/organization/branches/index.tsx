import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, GitBranch } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { queryKeys } from '@/core/query/query-keys'
import { createBranchFn, getLookupsFn, listBranchesFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/branches/')({
  component: BranchesListPage,
})

function BranchesListPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    code: '',
    nameEn: '',
    nameAr: '',
    branchType: 'REGIONAL' as const,
    isHeadOffice: false,
    countryId: '',
    cityId: '',
    addressLine1: '',
    email: '',
    phone: '',
  })

  const query = useQuery({
    queryKey: queryKeys.branches(adminUser.activeCompanyId, { q: search }),
    queryFn: () => listBranchesFn({ data: { q: search || undefined } }),
  })
  const lookups = useQuery({ queryKey: queryKeys.lookups, queryFn: () => getLookupsFn() })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createBranchFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['org', 'branches'] })
      setOpen(false)
      setForm({ code: '', nameEn: '', nameAr: '', branchType: 'REGIONAL', isHeadOffice: false, countryId: '', cityId: '', addressLine1: '', email: '', phone: '' })
      toast.success('Branch created')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create branch')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Branches"
        subtitle="Offices and regional branches belonging to the active company."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-1.5"><Plus className="h-4 w-4" />Create Branch</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create Branch</DialogTitle></DialogHeader>
              <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5"><Label>Code *</Label><Input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></div>
                <div className="space-y-1.5">
                  <Label>Type</Label>
                  <select className="h-10 w-full rounded-md border border-emerald-900/20 px-3 text-sm" value={form.branchType} onChange={(e) => setForm({ ...form, branchType: e.target.value as typeof form.branchType })}>
                    <option value="HEAD_OFFICE">Head Office</option>
                    <option value="REGIONAL">Regional</option>
                    <option value="SALES">Sales</option>
                    <option value="OPERATIONS">Operations</option>
                    <option value="VIRTUAL">Virtual</option>
                  </select>
                </div>
                <div className="space-y-1.5"><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
                <div className="space-y-1.5"><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
                <div className="space-y-1.5">
                  <Label>Country *</Label>
                  <select required className="h-10 w-full rounded-md border border-emerald-900/20 px-3 text-sm" value={form.countryId} onChange={(e) => setForm({ ...form, countryId: e.target.value })}>
                    <option value="">Select…</option>
                    {lookups.data?.countries.map((c) => <option key={c.id} value={c.id}>{c.nameEn}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                <div className="col-span-full flex items-center justify-between rounded-lg border p-3">
                  <Label>Head Office Branch</Label>
                  <Switch checked={form.isHeadOffice} onCheckedChange={(v) => setForm({ ...form, isHeadOffice: v })} />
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

      <Input placeholder="Search branches…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm" />

      {query.data?.length ? (
        <div className="rounded-xl border border-emerald-900/10 bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Manager</TableHead>
                <TableHead>Employees</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="font-mono text-xs font-semibold">{b.code}</TableCell>
                  <TableCell>
                    <div className="font-medium">
                      {b.nameEn}
                      {b.isHeadOffice && <span className="ms-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">HQ</span>}
                    </div>
                    <div className="text-xs text-emerald-900/60">{b.nameAr}</div>
                  </TableCell>
                  <TableCell className="text-xs">{b.branchType}</TableCell>
                  <TableCell className="text-xs">{b.country.nameEn}{b.city ? `, ${b.city.nameEn}` : ''}</TableCell>
                  <TableCell className="text-xs">{b.manager?.fullNameEn ?? '—'}</TableCell>
                  <TableCell className="text-xs">{b._count.primaryEmployees}</TableCell>
                  <TableCell><StatusBadge status={b.status} /></TableCell>
                  <TableCell>
                    <Link to="/admin/organization/branches/$id" params={{ id: b.id }} className="text-xs font-medium text-emerald-700 hover:underline">
                      Details
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState icon={<GitBranch className="h-5 w-5" />} title="No branches found" description="Create your first branch or select a company in the header." />
      )}
    </div>
  )
}
