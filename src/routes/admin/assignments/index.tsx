import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  formatInteger,
  getSiteName,
  pickLocalized,
  translateError,
} from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import {
  assignPortfolioToEmployeeFn,
  assignPropertyToEmployeeFn,
  createPortfolioFn,
  endPropertyAssignmentFn,
  getEmployeeWorkloadFn,
  listPortfoliosFn,
  listStaffAssignmentsFn,
} from '@/modules/staff-assignments/interface/server-fns'
import { listEmployeesFn } from '@/modules/employees/interface/server-fns'

export const Route = createFileRoute('/admin/assignments/')({
  component: StaffAssignmentsPage,
})

function StaffAssignmentsPage() {
  const { t } = useTranslation(['employees', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()

  useLocalizedDocumentTitle(
    `${t('assignments.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`,
  )

  const [propForm, setPropForm] = useState({
    employeeId: '',
    propertyId: '',
    unitId: '',
    responsibility: 'PRIMARY_AGENT' as const,
    effectiveFrom: new Date().toISOString().slice(0, 10),
  })
  const [pfForm, setPfForm] = useState({ code: '', nameEn: '', nameAr: '', propertyIdsText: '' })
  const [pfAssign, setPfAssign] = useState({
    employeeId: '',
    portfolioId: '',
    effectiveFrom: new Date().toISOString().slice(0, 10),
  })

  const assignsQ = useQuery({
    queryKey: queryKeys.staffAssignments(adminUser.activeCompanyId),
    queryFn: () => listStaffAssignmentsFn({ data: {} }),
  })
  const portfoliosQ = useQuery({
    queryKey: queryKeys.portfolios(adminUser.activeCompanyId),
    queryFn: () => listPortfoliosFn(),
  })
  const workloadQ = useQuery({
    queryKey: queryKeys.workload(adminUser.activeCompanyId),
    queryFn: () => getEmployeeWorkloadFn(),
  })
  const empsQ = useQuery({
    queryKey: queryKeys.employees(adminUser.activeCompanyId, { status: 'ACTIVE' }),
    queryFn: () => listEmployeesFn({ data: { status: 'ACTIVE', pageSize: 100 } }),
  })

  const maxLoad = Math.max(1, ...(workloadQ.data?.map((w) => w.totalLoad) ?? [1]))

  return (
    <div className="space-y-6">
      <PageHeader title={t('assignments.title')} subtitle={t('assignments.subtitle')} />

      <Tabs defaultValue="properties">
        <TabsList>
          <TabsTrigger value="properties">{t('assignments.tabProperties')}</TabsTrigger>
          <TabsTrigger value="portfolios">{t('assignments.tabPortfolios')}</TabsTrigger>
          <TabsTrigger value="workload">{t('assignments.tabWorkload')}</TabsTrigger>
        </TabsList>

        <TabsContent value="properties" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('assignments.assignPropertyTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  try {
                    await assignPropertyToEmployeeFn({ data: propForm })
                    await queryClient.invalidateQueries({ queryKey: ['staff'] })
                    setPropForm({ ...propForm, propertyId: '', unitId: '' })
                    toast.success(t('assignments.propertyAssigned'))
                  } catch (err) {
                    toast.error(translateError(err, t))
                  }
                }}
                className="grid gap-3 sm:grid-cols-5"
              >
                <select
                  required
                  className="h-10 rounded-md border px-2 text-sm"
                  value={propForm.employeeId}
                  onChange={(e) => setPropForm({ ...propForm, employeeId: e.target.value })}
                >
                  <option value="">{t('assignments.employeePlaceholder')}</option>
                  {empsQ.data?.items.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {pickLocalized(emp.fullNameEn, emp.fullNameAr, locale)}
                    </option>
                  ))}
                </select>
                <Input
                  dir="ltr"
                  required
                  placeholder={t('assignments.propertyIdPlaceholder')}
                  value={propForm.propertyId}
                  onChange={(e) => setPropForm({ ...propForm, propertyId: e.target.value })}
                />
                <Input
                  dir="ltr"
                  placeholder={t('assignments.unitIdPlaceholder')}
                  value={propForm.unitId}
                  onChange={(e) => setPropForm({ ...propForm, unitId: e.target.value })}
                />
                <Input
                  type="date"
                  dir="ltr"
                  required
                  value={propForm.effectiveFrom}
                  onChange={(e) => setPropForm({ ...propForm, effectiveFrom: e.target.value })}
                />
                <Button type="submit">{t('assignments.assign')}</Button>
              </form>
            </CardContent>
          </Card>

          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('assignments.colEmployee')}</TableHead>
                  <TableHead>{t('assignments.colPropertyUnit')}</TableHead>
                  <TableHead>{t('assignments.colResponsibility')}</TableHead>
                  <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignsQ.data?.property.length ? (
                  assignsQ.data.property.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="text-sm font-medium">
                        {pickLocalized(p.employee.fullNameEn, p.employee.fullNameAr, locale)}
                      </TableCell>
                      <TableCell className="font-mono text-xs" dir="ltr">
                        {p.propertyId}
                        {p.unitId ? ` / ${p.unitId}` : ''}
                      </TableCell>
                      <TableCell className="text-xs">
                        {t(`assignments.responsibilities.${p.responsibility}` as never, {
                          defaultValue: p.responsibility,
                        })}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={p.status} />
                      </TableCell>
                      <TableCell>
                        {p.status === 'ACTIVE' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              try {
                                await endPropertyAssignmentFn({ data: { id: p.id } })
                                await queryClient.invalidateQueries({ queryKey: ['staff'] })
                                toast.success(t('assignments.assignmentEnded'))
                              } catch (err) {
                                toast.error(translateError(err, t))
                              }
                            }}
                          >
                            {t('assignments.end')}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="py-6 text-center text-xs text-muted-foreground">
                      {t('assignments.noPropertyAssignments')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="portfolios" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t('assignments.createPortfolio')}</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    try {
                      await createPortfolioFn({
                        data: {
                          code: pfForm.code,
                          nameEn: pfForm.nameEn,
                          nameAr: pfForm.nameAr,
                          propertyIds: pfForm.propertyIdsText
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        },
                      })
                      await queryClient.invalidateQueries({ queryKey: ['staff'] })
                      setPfForm({ code: '', nameEn: '', nameAr: '', propertyIdsText: '' })
                      toast.success(t('assignments.portfolioCreated'))
                    } catch (err) {
                      toast.error(translateError(err, t))
                    }
                  }}
                  className="space-y-3"
                >
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div>
                      <Label>{t('app.code', { ns: 'common' })} *</Label>
                      <Input
                        dir="ltr"
                        required
                        value={pfForm.code}
                        onChange={(e) => setPfForm({ ...pfForm, code: e.target.value.toUpperCase() })}
                      />
                    </div>
                    <div>
                      <Label>{t('assignments.nameEn')} *</Label>
                      <Input
                        dir="ltr"
                        required
                        value={pfForm.nameEn}
                        onChange={(e) => setPfForm({ ...pfForm, nameEn: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>{t('assignments.nameAr')} *</Label>
                      <Input
                        dir="rtl"
                        required
                        value={pfForm.nameAr}
                        onChange={(e) => setPfForm({ ...pfForm, nameAr: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <Label>{t('assignments.propertyIdsLabel')}</Label>
                    <Input
                      dir="ltr"
                      value={pfForm.propertyIdsText}
                      onChange={(e) => setPfForm({ ...pfForm, propertyIdsText: e.target.value })}
                    />
                  </div>
                  <Button type="submit">{t('assignments.createPortfolio')}</Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t('assignments.assignPortfolio')}</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    try {
                      await assignPortfolioToEmployeeFn({ data: pfAssign })
                      await queryClient.invalidateQueries({ queryKey: ['staff'] })
                      toast.success(t('assignments.portfolioAssigned'))
                    } catch (err) {
                      toast.error(translateError(err, t))
                    }
                  }}
                  className="space-y-3"
                >
                  <div>
                    <Label>{t('assignments.colEmployee')} *</Label>
                    <select
                      required
                      className="h-10 w-full rounded-md border px-3 text-sm"
                      value={pfAssign.employeeId}
                      onChange={(e) => setPfAssign({ ...pfAssign, employeeId: e.target.value })}
                    >
                      <option value="">{t('app.selectOption', { ns: 'common' })}</option>
                      {empsQ.data?.items.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {pickLocalized(emp.fullNameEn, emp.fullNameAr, locale)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label>{t('assignments.portfolio')} *</Label>
                    <select
                      required
                      className="h-10 w-full rounded-md border px-3 text-sm"
                      value={pfAssign.portfolioId}
                      onChange={(e) => setPfAssign({ ...pfAssign, portfolioId: e.target.value })}
                    >
                      <option value="">{t('app.selectOption', { ns: 'common' })}</option>
                      {portfoliosQ.data?.map((p) => (
                        <option key={p.id} value={p.id}>
                          {pickLocalized(p.nameEn, p.nameAr, locale)} ({p.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <Button type="submit">{t('assignments.assignPortfolio')}</Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="workload">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('assignments.workloadTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {workloadQ.data?.map((w) => (
                <div key={w.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-foreground">
                      {pickLocalized(w.fullNameEn, w.fullNameAr, locale)}{' '}
                      <span className="text-muted-foreground">
                        ({pickLocalized(w.primaryDepartment.nameEn, w.primaryDepartment.nameAr, locale)})
                      </span>
                    </span>
                    <span className="font-mono text-tint-teal-ink">
                      {t('assignments.workloadSummary', {
                        points: formatInteger(w.totalLoad, locale),
                        props: formatInteger(w._count.propertyAssignments, locale),
                        portfolios: formatInteger(w._count.portfolioAssignments, locale),
                        teams: formatInteger(w._count.teamMemberships, locale),
                      })}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-cobalt-soft">
                    <div
                      className="h-full rounded-full bg-cobalt transition-all"
                      style={{ width: `${Math.round((w.totalLoad / maxLoad) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
