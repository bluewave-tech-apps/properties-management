import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { listPropertyTypesFn } from '@/modules/properties/interface/pm-catalog-fns'
import { listBranchesFn } from '@/modules/organization/interface/server-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/')({
  component: AdminPropertiesListPage,
})

function AdminPropertiesListPage() {
  const { adminUser } = Route.useRouteContext()
  const locale = useAdminUiStore((s) => s.locale)
  const [q, setQ] = useState('')
  const [branchId, setBranchId] = useState('')
  const [propertyTypeId, setPropertyTypeId] = useState('')
  const [managementType, setManagementType] = useState('')
  const [lifecycleStatus, setLifecycleStatus] = useState('')
  const [page, setPage] = useState(1)

  const filters = {
    q: q || undefined,
    branchId: branchId || undefined,
    propertyTypeId: propertyTypeId || undefined,
    managementType: (managementType || undefined) as 'COMPANY_OWNED' | 'MANAGED_ON_BEHALF' | undefined,
    lifecycleStatus: (lifecycleStatus || undefined) as
      | 'DRAFT'
      | 'PENDING_APPROVAL'
      | 'ACTIVE'
      | 'INACTIVE'
      | 'UNDER_MAINTENANCE'
      | 'REJECTED'
      | 'ARCHIVED'
      | undefined,
    page,
    pageSize: 20,
  }

  const listQ = useQuery({
    queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, filters),
    queryFn: () => listPmPropertiesFn({ data: filters }),
  })
  const typesQ = useQuery({
    queryKey: queryKeys.pmTypes(adminUser.activeCompanyId),
    queryFn: () => listPropertyTypesFn(),
  })
  const branchesQ = useQuery({
    queryKey: queryKeys.branches(adminUser.activeCompanyId),
    queryFn: () => listBranchesFn({ data: {} }),
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Properties"
        subtitle={`${listQ.data?.total ?? 0} total properties in active company scope.`}
        actions={
          hasClientPermission(adminUser, 'properties.property.create') && (
            <Button asChild className="gap-1.5">
              <Link to="/admin/properties/new"><Plus className="h-4 w-4" />Register Property</Link>
            </Button>
          )
        }
      />

      <div className="grid gap-3 rounded-xl border border-emerald-900/10 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Input placeholder="Search code, name, deed…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
        <select className="h-10 rounded-md border border-emerald-900/15 bg-white px-3 text-sm" value={branchId} onChange={(e) => { setBranchId(e.target.value); setPage(1) }}>
          <option value="">All Branches</option>
          {branchesQ.data?.map((b) => <option key={b.id} value={b.id}>{locale === 'AR' ? b.nameAr : b.nameEn}</option>)}
        </select>
        <select className="h-10 rounded-md border border-emerald-900/15 bg-white px-3 text-sm" value={propertyTypeId} onChange={(e) => { setPropertyTypeId(e.target.value); setPage(1) }}>
          <option value="">All Types</option>
          {typesQ.data?.map((t) => <option key={t.id} value={t.id}>{locale === 'AR' ? t.nameAr : t.nameEn}</option>)}
        </select>
        <select className="h-10 rounded-md border border-emerald-900/15 bg-white px-3 text-sm" value={managementType} onChange={(e) => { setManagementType(e.target.value); setPage(1) }}>
          <option value="">All Management Types</option>
          <option value="COMPANY_OWNED">Company Owned</option>
          <option value="MANAGED_ON_BEHALF">Managed on Behalf</option>
        </select>
        <select className="h-10 rounded-md border border-emerald-900/15 bg-white px-3 text-sm" value={lifecycleStatus} onChange={(e) => { setLifecycleStatus(e.target.value); setPage(1) }}>
          <option value="">Any Lifecycle Status</option>
          {['DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'INACTIVE', 'UNDER_MAINTENANCE', 'REJECTED', 'ARCHIVED'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Property</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Management</TableHead>
              <TableHead>Structure</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Published</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {(listQ.data?.items ?? []).length > 0 ? (
              listQ.data?.items.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs font-semibold text-emerald-800">{p.code}</TableCell>
                  <TableCell>
                    <p className="font-medium text-emerald-950">{locale === 'AR' ? p.nameAr : p.nameEn}</p>
                    <p className="text-xs text-emerald-900/55">{p.city ? (locale === 'AR' ? p.city.nameAr : p.city.nameEn) : '—'}</p>
                  </TableCell>
                  <TableCell className="text-xs">{locale === 'AR' ? p.branch.nameAr : p.branch.nameEn}</TableCell>
                  <TableCell className="text-xs">{locale === 'AR' ? p.propertyType.nameAr : p.propertyType.nameEn}</TableCell>
                  <TableCell><Badge variant="outline" className="text-[10px]">{p.managementType}</Badge></TableCell>
                  <TableCell className="text-xs">{p.counts.buildings} bld · {p.counts.units} unit</TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Badge className="w-fit text-[10px]">{p.lifecycleStatus}</Badge>
                      {p.approvalStatus !== 'APPROVED' && (
                        <Badge variant="outline" className="w-fit text-[10px]">{p.approvalStatus}</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">{p.isPublished ? 'Yes' : 'No'}</TableCell>
                  <TableCell>
                    <Link to="/admin/properties/$id" params={{ id: p.id }} className="text-xs font-medium text-emerald-700 hover:underline">
                      Open
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow><TableCell colSpan={9} className="h-32 text-center text-sm text-emerald-900/55">No properties found.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-center gap-3">
        <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
        <span className="text-sm text-emerald-900/60">Page {page} of {listQ.data?.totalPages ?? 1}</span>
        <Button variant="outline" disabled={page >= (listQ.data?.totalPages ?? 1)} onClick={() => setPage((p) => p + 1)}>Next</Button>
      </div>
    </div>
  )
}
