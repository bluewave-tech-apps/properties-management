import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatInteger, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { addTeamMemberFn, endTeamMemberFn, getTeamFn } from '@/modules/organization/interface/server-fns'
import { listEmployeesFn } from '@/modules/employees/interface/server-fns'

export const Route = createFileRoute('/admin/teams/$id')({
  component: TeamDetailsPage,
})

function TeamDetailsPage() {
  const { id } = Route.useParams()
  const { t } = useTranslation(['org', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [employeeId, setEmployeeId] = useState('')
  const [roleLabel, setRoleLabel] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().slice(0, 10))

  const teamQ = useQuery({ queryKey: queryKeys.team(id), queryFn: () => getTeamFn({ data: { id } }) })
  const empsQ = useQuery({
    queryKey: queryKeys.employees(adminUser.activeCompanyId, { status: 'ACTIVE' }),
    queryFn: () => listEmployeesFn({ data: { status: 'ACTIVE', pageSize: 100 } }),
  })

  const team = teamQ.data
  const pageTitle = team
    ? `${pickLocalized(team.nameEn, team.nameAr, locale)} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`
    : `${t('teams.details.pageTitle')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`

  useLocalizedDocumentTitle(pageTitle)

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!employeeId) return
    try {
      await addTeamMemberFn({ data: { teamId: id, employeeId, roleLabel, effectiveFrom } })
      await queryClient.invalidateQueries({ queryKey: queryKeys.team(id) })
      setEmployeeId('')
      setRoleLabel('')
      toast.success(t('teams.details.memberAdded'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const handleEnd = async (memberId: string) => {
    try {
      await endTeamMemberFn({ data: { id: memberId } })
      await queryClient.invalidateQueries({ queryKey: queryKeys.team(id) })
      toast.success(t('teams.details.membershipEnded'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  if (teamQ.isLoading) return <div className="h-48 animate-pulse rounded-xl bg-surface-subtle" />
  if (!team) return <div className="text-sm text-red-700">{t('teams.notFound')}</div>

  const primaryName = pickLocalized(team.nameEn, team.nameAr, locale)
  const secondaryName = locale === 'AR' ? team.nameEn : team.nameAr

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${primaryName} (${team.code})`}
        subtitle={team.description ?? secondaryName}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin/teams">{t('app.back', { ns: 'common' })}</Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('teams.details.assignMember')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-1">
              <Label>{t('teams.details.employee')}</Label>
              <select
                required
                className="h-10 w-full rounded-md border border-hairline-strong px-3 text-sm"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
              >
                <option value="">{t('app.selectOption', { ns: 'common' })}</option>
                {empsQ.data?.items.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {pickLocalized(emp.fullNameEn, emp.fullNameAr, locale)} ({emp.employeeNumber})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>{t('teams.details.roleLabel')}</Label>
              <Input
                value={roleLabel}
                onChange={(e) => setRoleLabel(e.target.value)}
                placeholder={t('teams.details.roleLabelPlaceholder')}
              />
            </div>
            <div className="space-y-1">
              <Label>{t('teams.details.effectiveFrom')}</Label>
              <Input
                type="date"
                dir="ltr"
                required
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full">
                {t('teams.details.addMember')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t('teams.details.membershipHistory', {
              count: formatInteger(team.members.length, locale),
            })}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('teams.details.employee')}</TableHead>
                <TableHead>{t('teams.details.deptBranch')}</TableHead>
                <TableHead>{t('teams.details.role')}</TableHead>
                <TableHead>{t('teams.details.effective')}</TableHead>
                <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {team.members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <Link
                      to="/admin/employees/$id"
                      params={{ id: m.employee.id }}
                      className="font-medium text-cobalt hover:underline"
                    >
                      {pickLocalized(m.employee.fullNameEn, m.employee.fullNameAr, locale)}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs">
                    {pickLocalized(m.employee.primaryDepartment.nameEn, m.employee.primaryDepartment.nameAr, locale)} / {pickLocalized(m.employee.primaryBranch.nameEn, m.employee.primaryBranch.nameAr, locale)}
                  </TableCell>
                  <TableCell className="text-xs">
                    {m.roleLabel ?? t('teams.details.defaultMember')}
                  </TableCell>
                  <TableCell className="text-xs">
                    {formatDate(m.effectiveFrom, locale)}{' '}
                    <span className="inline-block rtl:rotate-180" aria-hidden="true">→</span>{' '}
                    {m.effectiveTo ? formatDate(m.effectiveTo, locale) : t('teams.details.present')}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={m.status} />
                  </TableCell>
                  <TableCell>
                    {m.status === 'ACTIVE' && (
                      <Button variant="ghost" size="sm" onClick={() => handleEnd(m.id)}>
                        {t('teams.details.end')}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
