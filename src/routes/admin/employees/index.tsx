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
import { getSiteName, pickLocalized } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { listEmployeesFn } from '@/modules/employees/interface/server-fns'

export const Route = createFileRoute('/admin/employees/')({
  component: EmployeesListPage,
})

const EMPLOYEE_STATUSES = [
  'DRAFT',
  'PENDING_APPROVAL',
  'ACTIVE',
  'SUSPENDED',
  'ON_LEAVE',
  'TERMINATED',
  'ARCHIVED',
] as const

function EmployeesListPage() {
  const { t } = useTranslation(['employees', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const { adminUser } = Route.useRouteContext()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)

  useLocalizedDocumentTitle(
    `${t('title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`,
  )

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
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          <Button asChild>
            <Link to="/admin/employees/new" className="gap-1.5">
              <Plus className="h-4 w-4" />
              {t('createEmployee')}
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-3">
        <Input
          placeholder={t('app.search', { ns: 'common' })}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          className="max-w-sm"
        />
        <select
          className="h-10 rounded-md border border-hairline-strong bg-surface px-3 text-sm"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(1)
          }}
        >
          <option value="">{t('list.allStatuses')}</option>
          {EMPLOYEE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`status.${s}`, { ns: 'common' })}
            </option>
          ))}
        </select>
      </div>

      {query.isLoading ? (
        <div className="h-48 animate-pulse rounded-xl bg-surface-subtle" />
      ) : query.data?.items.length ? (
        <div className="rounded-xl border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>{t('app.name', { ns: 'common' })}</TableHead>
                <TableHead>{t('jobTitle')}</TableHead>
                <TableHead>{t('list.branchDept')}</TableHead>
                <TableHead>{t('list.account')}</TableHead>
                <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.items.map((emp) => {
                const linked = emp.userLinks[0]?.userProfile
                const primaryName = pickLocalized(emp.fullNameEn, emp.fullNameAr, locale)
                const secondaryName = locale === 'AR' ? emp.fullNameEn : emp.fullNameAr
                return (
                  <TableRow key={emp.id}>
                    <TableCell className="font-mono text-xs font-semibold" dir="ltr">
                      {emp.employeeNumber}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{primaryName}</div>
                      {secondaryName && secondaryName !== primaryName && (
                        <div className="text-xs text-muted-foreground">{secondaryName}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      {pickLocalized(emp.jobTitleEn, emp.jobTitleAr, locale)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {pickLocalized(emp.primaryBranch.nameEn, emp.primaryBranch.nameAr, locale)}
                      <div className="text-muted-foreground">
                        {pickLocalized(emp.primaryDepartment.nameEn, emp.primaryDepartment.nameAr, locale)}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      {linked ? (
                        <span className="text-cobalt" dir="ltr">{linked.email}</span>
                      ) : (
                        <span className="text-ink-subtle">{t('list.unlinked')}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={emp.status} />
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/admin/employees/$id"
                        params={{ id: emp.id }}
                        className="text-xs font-medium text-cobalt hover:underline"
                      >
                        {t('list.profile')}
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
          title={t('list.emptyTitle')}
          description={t('list.emptyDescription')}
          action={
            <Button asChild>
              <Link to="/admin/employees/new">{t('createEmployee')}</Link>
            </Button>
          }
        />
      )}
    </div>
  )
}
