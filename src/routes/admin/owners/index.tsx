import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, GitMerge, Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/ui/status-badge'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import {
  exportOwnersExcelFn,
  listOwnersDirectoryFn,
  mergeOwnersFn,
  upsertOwnerFn,
} from '@/modules/owners/interface/owners-fns'
import { downloadBase64File } from '@/modules/owners/presentation/owner-download'

export const Route = createFileRoute('/admin/owners/')({
  component: OwnersListPage,
})

function OwnersListPage() {
  const { adminUser } = Route.useRouteContext()
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [ownerType, setOwnerType] = useState('')
  const [page, setPage] = useState(1)
  const [createOpen, setCreateOpen] = useState(false)
  const [mergeOpen, setMergeOpen] = useState(false)
  const [mergeForm, setMergeForm] = useState({ sourceOwnerId: '', targetOwnerId: '', reason: '' })
  const [form, setForm] = useState({
    ownerType: 'INDIVIDUAL' as 'INDIVIDUAL' | 'COMPANY' | 'ORGANIZATION' | 'LEGAL_ENTITY',
    classification: 'RETAIL' as const,
    nameEn: '',
    nameAr: '',
    email: '',
    phone: '',
    nationalId: '',
    passportNo: '',
    taxRegistrationNo: '',
    commercialRegistrationNo: '',
    payoutPolicy: 'ON_DEMAND' as const,
  })

  const filters = {
    search: search || undefined,
    status: (status || undefined) as undefined,
    ownerType: (ownerType || undefined) as undefined,
    page,
    pageSize: 20,
  }
  const listQ = useQuery({
    queryKey: queryKeys.ownersList(adminUser.activeCompanyId, filters),
    queryFn: () => listOwnersDirectoryFn({ data: filters }),
  })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await upsertOwnerFn({ data: form })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setCreateOpen(false)
      setForm({
        ownerType: 'INDIVIDUAL',
        classification: 'RETAIL',
        nameEn: '',
        nameAr: '',
        email: '',
        phone: '',
        nationalId: '',
        passportNo: '',
        taxRegistrationNo: '',
        commercialRegistrationNo: '',
        payoutPolicy: 'ON_DEMAND',
      })
      toast.success('Owner registered.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create owner')
    }
  }

  const handleMerge = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await mergeOwnersFn({ data: mergeForm })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setMergeOpen(false)
      setMergeForm({ sourceOwnerId: '', targetOwnerId: '', reason: '' })
      toast.success('Duplicate owner merged and archived safely.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Merge failed')
    }
  }

  const handleExport = async () => {
    try {
      const file = await exportOwnersExcelFn()
      downloadBase64File(file)
      toast.success('Excel exported.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owners Directory"
        subtitle="Manage individual, corporate, and institutional owners with encrypted PII, duplicate detection, and lifecycle governance."
        actions={
          <div className="flex flex-wrap gap-2">
            {hasClientPermission(adminUser, 'owners.report.export') && (
              <Button variant="outline" size="sm" onClick={handleExport} className="gap-1.5">
                <Download className="h-4 w-4" /> Excel
              </Button>
            )}
            {hasClientPermission(adminUser, 'owners.owner.merge') && (
              <Dialog open={mergeOpen} onOpenChange={setMergeOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <GitMerge className="h-4 w-4" /> Merge Duplicates
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Controlled Owner Merge</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleMerge} className="space-y-3">
                    <p className="text-xs text-amber-800">
                      Source owner will be archived (never deleted) and linked to the surviving target owner. Historical ownership & financial records remain immutable.
                    </p>
                    <div className="space-y-1">
                      <Label>Duplicate Source Owner</Label>
                      <select
                        required
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={mergeForm.sourceOwnerId}
                        onChange={(e) => setMergeForm({ ...mergeForm, sourceOwnerId: e.target.value })}
                      >
                        <option value="">Select source owner...</option>
                        {(listQ.data?.items ?? []).map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.code} — {o.nameEn}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Surviving Target Owner</Label>
                      <select
                        required
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={mergeForm.targetOwnerId}
                        onChange={(e) => setMergeForm({ ...mergeForm, targetOwnerId: e.target.value })}
                      >
                        <option value="">Select target owner...</option>
                        {(listQ.data?.items ?? []).map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.code} — {o.nameEn}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Reason *</Label>
                      <Input
                        required
                        minLength={5}
                        value={mergeForm.reason}
                        onChange={(e) => setMergeForm({ ...mergeForm, reason: e.target.value })}
                        placeholder="Duplicate national ID verified by legal team"
                      />
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setMergeOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit">Confirm Merge</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
            {hasClientPermission(adminUser, 'owners.owner.create') && (
              <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-1.5">
                    <Plus className="h-4 w-4" /> Register Owner
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-xl">
                  <DialogHeader>
                    <DialogTitle>Register New Owner</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleCreate} className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label>Owner Type</Label>
                        <select
                          className="h-10 w-full rounded-md border px-3 text-sm"
                          value={form.ownerType}
                          onChange={(e) =>
                            setForm({ ...form, ownerType: e.target.value as typeof form.ownerType })
                          }
                        >
                          <option value="INDIVIDUAL">Individual</option>
                          <option value="COMPANY">Company</option>
                          <option value="ORGANIZATION">Organization</option>
                          <option value="LEGAL_ENTITY">Other Legal Entity</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>Classification</Label>
                        <select
                          className="h-10 w-full rounded-md border px-3 text-sm"
                          value={form.classification}
                          onChange={(e) =>
                            setForm({ ...form, classification: e.target.value as typeof form.classification })
                          }
                        >
                          <option value="RETAIL">Retail</option>
                          <option value="HIGH_NET_WORTH">High Net Worth</option>
                          <option value="CORPORATE">Corporate</option>
                          <option value="INSTITUTIONAL">Institutional</option>
                          <option value="GOVERNMENT">Government</option>
                          <option value="FAMILY_OFFICE">Family Office</option>
                          <option value="DEVELOPER">Developer</option>
                          <option value="OTHER">Other</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>Name (EN) *</Label>
                        <Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Name (AR) *</Label>
                        <Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Email</Label>
                        <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Phone</Label>
                        <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>National ID (encrypted)</Label>
                        <Input value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Passport No (encrypted)</Label>
                        <Input value={form.passportNo} onChange={(e) => setForm({ ...form, passportNo: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Tax Reg No (encrypted)</Label>
                        <Input value={form.taxRegistrationNo} onChange={(e) => setForm({ ...form, taxRegistrationNo: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <Label>Commercial Reg (encrypted)</Label>
                        <Input value={form.commercialRegistrationNo} onChange={(e) => setForm({ ...form, commercialRegistrationNo: e.target.value })} />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit">Save Owner</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-900/10 bg-white p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute start-3 top-2.5 h-4 w-4 text-emerald-900/40" />
          <Input
            className="ps-9"
            placeholder="Search by code, name, email, or phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
        <select
          className="h-10 rounded-md border px-3 text-sm"
          value={ownerType}
          onChange={(e) => {
            setOwnerType(e.target.value)
            setPage(1)
          }}
        >
          <option value="">All Types</option>
          <option value="INDIVIDUAL">Individual</option>
          <option value="COMPANY">Company</option>
          <option value="ORGANIZATION">Organization</option>
          <option value="LEGAL_ENTITY">Legal Entity</option>
        </select>
        <select
          className="h-10 rounded-md border px-3 text-sm"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(1)
          }}
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PENDING_VERIFICATION">Pending Verification</option>
          <option value="ACTIVE">Active</option>
          <option value="REJECTED">Rejected</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="INACTIVE">Inactive</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Type / Class</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Assets / Banks / Docs</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {listQ.isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-sm text-emerald-900/55">
                  Loading owners...
                </TableCell>
              </TableRow>
            ) : (listQ.data?.items.length ?? 0) > 0 ? (
              listQ.data?.items.map((o) => (
                <TableRow key={o.id}>
                  <TableCell className="font-mono text-xs">{o.code}</TableCell>
                  <TableCell>
                    <p className="font-medium text-emerald-950">{o.nameEn}</p>
                    <p className="text-xs text-emerald-900/55">{o.nameAr}</p>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Badge variant="outline" className="w-fit text-[10px]">{o.ownerType}</Badge>
                      <span className="text-[11px] text-emerald-900/60">{o.classification}</span>
                    </div>
                  </TableCell>
                  <TableCell><StatusBadge status={o.status} /></TableCell>
                  <TableCell className="text-xs">{o.email ?? '—'}<br />{o.phone ?? '—'}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {o._count.ownerships} / {o._count.bankAccounts} / {o._count.documents}
                  </TableCell>
                  <TableCell>
                    <Button asChild size="sm" variant="outline">
                      <Link to="/admin/owners/$id" params={{ id: o.id }}>Open</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-sm text-emerald-900/55">
                  No owners found matching the current filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {listQ.data && listQ.data.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-emerald-900/70">
          <span>
            Page {listQ.data.page} of {listQ.data.totalPages} ({listQ.data.total} total)
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= listQ.data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
