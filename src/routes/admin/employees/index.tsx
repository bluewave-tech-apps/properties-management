import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Plus, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { queryKeys } from '@/core/query/query-keys'
import { listEmployeesFn } from '@/modules/employees/interface/server-fns'

export const Route = createFileRoute('/admin/employees/')({
  component: EmployeesListPage,
})

function EmployeesListPage() {
  const { t } = useTranslation()
  const { adminUser } = Route.useRouteContext()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)

  const query = useQuery({
    queryKey: queryKeys.employees(adminUser.activeCompanyId, { q: search, status, page }),
    queryFn: () =>
      listEmployeesFn({
        data: {
          q: search || undefined,
          status: (status || undefined) as never,
          page,
          pageSize: 15,
        },
      }),
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('employees.title')}
        subtitle={t('employees.subtitle')}
        actions={
          <Button asChild>
            <Link to="/admin/employees/new" className="gap-1.5">
              <Plus className="h-4 w-4" />
              {t('employees.createEmployee')}
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-3">
        <Input
          placeholder={t('app.search')}
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          className="max-w-sm"
        />
        <select
          className="h-10 rounded-md border border-emerald-900/20 bg-white px-3 text-sm"
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1) }}
        >
          <option value="">All Statuses</option>
          {['DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED', 'ON_LEAVE', 'TERMINATED', 'ARCHIVED'].map((s) => (
            <option key={s} value={s}>{s.replace('_', ' ')}</option>
          ))}
        </select>
      </div>

      {query.isLoading ? (
        <div className="h-48 animate-pulse rounded-xl bg-emerald-900/10" />
      ) : query.data?.items.length ? (
        <div className="rounded-xl border border-emerald-900/10 bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Job Title</TableHead>
                <TableHead>Branch / Dept</TableHead>
                <TableHead>Account</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.items.map((emp) => {
                const linked = emp.userLinks[0]?.userProfile
                return (
                  <TableRow key={emp.id}>
                    <TableCell className="font-mono text-xs font-semibold">{emp.employeeNumber}</TableCell>
                    <TableCell>
                      <div className="font-medium text-emerald-950">{emp.fullNameEn}</div>
                      {emp.fullNameAr && <div className="text-xs text-emerald-900/60">{emp.fullNameAr}</div>}
                    </TableCell>
                    <TableCell className="text-xs">{emp.jobTitleEn}</TableCell>
                    <TableCell className="text-xs">
                      {emp.primaryBranch.nameEn}
                      <div className="text-emerald-900/55">{emp.primaryDepartment.nameEn}</div>
                    </TableCell>
                    <TableCell className="text-xs">
                      {linked ? (
                        <span className="text-emerald-700">{linked.email}</span>
                      ) : (
                        <span className="text-emerald-900/45">Unlinked</span>
                      )}
                    </TableCell>
                    <TableCell><StatusBadge status={emp.status} /></TableCell>
                    <TableCell>
                      <Link
                        to="/admin/employees/$id"
                        params={{ id: emp.id }}
                        className="text-xs font-medium text-emerald-700 hover:underline"
                      >
                        Profile
                      </Link>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No employees found"
          description="Add employees to build your branch, department, and team directories."
          action={
            <Button asChild>
              <Link to="/admin/employees/new">{t('employees.createEmployee')}</Link>
            </Button>
          }
        />
      )}
    </div>
  )
}
