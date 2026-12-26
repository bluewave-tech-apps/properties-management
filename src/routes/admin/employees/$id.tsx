import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowLeftRight } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  formatDate,
  formatDateTime,
  formatInteger,
  getSiteName,
  pickLocalized,
  translateError,
} from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { changeEmployeeStatusFn, getEmployeeFn, transferEmployeeFn } from '@/modules/employees/interface/server-fns'
import { listBranchesFn, listDepartmentsFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/employees/$id')({
  component: EmployeeProfilePage,
})

function EmployeeProfilePage() {
  const { id } = Route.useParams()
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['employees', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const queryClient = useQueryClient()

  const query = useQuery({ queryKey: queryKeys.employee(id), queryFn: () => getEmployeeFn({ data: { id } }) })
  const branches = useQuery({
    queryKey: queryKeys.branches(adminUser.activeCompanyId),
    queryFn: () => listBranchesFn({ data: {} }),
  })
  const depts = useQuery({
    queryKey: queryKeys.departments(adminUser.activeCompanyId),
    queryFn: () => listDepartmentsFn({ data: {} }),
  })

  const [transferOpen, setTransferOpen] = useState(false)
  const [transferForm, setTransferForm] = useState({
    newBranchId: '',
    newDepartmentId: '',
    newJobTitleEn: '',
    effectiveDate: new Date().toISOString().slice(0, 10),
    eventType: 'TRANSFERRED' as 'TRANSFERRED' | 'PROMOTED',
    reason: '',
  })

  const loadedEmp = query.data?.employee
  const pageTitle = loadedEmp
    ? `${pickLocalized(loadedEmp.fullNameEn, loadedEmp.fullNameAr, locale)} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`
    : `${t('profile.pageTitle')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`

  useLocalizedDocumentTitle(pageTitle)

  if (query.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-surface-subtle" />
  if (!query.data) return <div className="text-sm text-red-700">{t('profile.notFound')}</div>

  const { employee: emp, auditLogs } = query.data
  const activeLink = emp.userLinks.find((l) => l.isActive)

  const handleOpenTransfer = () => {
    setTransferForm({
      newBranchId: emp.primaryBranchId,
      newDepartmentId: emp.primaryDepartmentId,
      newJobTitleEn: emp.jobTitleEn,
      effectiveDate: new Date().toISOString().slice(0, 10),
      eventType: 'TRANSFERRED',
      reason: '',
    })
    setTransferOpen(true)
  }

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await transferEmployeeFn({ data: { employeeId: emp.id, ...transferForm } })
      await queryClient.invalidateQueries({ queryKey: queryKeys.employee(id) })
      setTransferOpen(false)
      toast.success(
        res.pendingApproval ? t('profile.transferPendingApproval') : t('profile.transferCompleted'),
      )
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const handleStatusChange = async (status: 'ACTIVE' | 'SUSPENDED' | 'TERMINATED') => {
    const localizedStatus = t(`status.${status}`, { ns: 'common' })
    const reason = window.prompt(t('profile.statusReasonPrompt', { status: localizedStatus }))
    if (!reason || reason.trim().length < 2) return
    try {
      await changeEmployeeStatusFn({ data: { employeeId: emp.id, status, reason } })
      await queryClient.invalidateQueries({ queryKey: queryKeys.employee(id) })
      toast.success(t('profile.statusUpdated', { status: localizedStatus }))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const displayName = pickLocalized(emp.fullNameEn, emp.fullNameAr, locale)
  const displayJobTitle = pickLocalized(emp.jobTitleEn, emp.jobTitleAr, locale)
  const displayBranch = pickLocalized(emp.primaryBranch.nameEn, emp.primaryBranch.nameAr, locale)
  const displayDept = pickLocalized(emp.primaryDepartment.nameEn, emp.primaryDepartment.nameAr, locale)
  const allScopes = activeLink?.userProfile.roleAssignments.flatMap((ra) => ra.scopes) ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${displayName} (${emp.employeeNumber})`}
        subtitle={`${displayJobTitle} · ${displayBranch} / ${displayDept}`}
        actions={
          <>
            <StatusBadge status={emp.status} />
            <Button variant="outline" size="sm" onClick={handleOpenTransfer} className="gap-1.5">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              {t('transferEmployee')}
            </Button>
            {emp.status === 'ACTIVE' && (
              <Button variant="destructive" size="sm" onClick={() => handleStatusChange('SUSPENDED')}>
                {t('profile.suspend')}
              </Button>
            )}
            {emp.status === 'SUSPENDED' && (
              <Button size="sm" onClick={() => handleStatusChange('ACTIVE')}>
                {t('profile.reinstate')}
              </Button>
            )}
            <Button variant="outline" size="sm" asChild>
              <Link to="/admin/employees">{t('app.back', { ns: 'common' })}</Link>
            </Button>
          </>
        }
      />

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">{t('tabs.overview')}</TabsTrigger>
          <TabsTrigger value="personal">{t('tabs.personal')}</TabsTrigger>
          <TabsTrigger value="employment">{t('tabs.employment')}</TabsTrigger>
          <TabsTrigger value="org">{t('tabs.org')}</TabsTrigger>
          <TabsTrigger value="teams">{t('tabs.teams')}</TabsTrigger>
          <TabsTrigger value="account">{t('tabs.account')}</TabsTrigger>
          <TabsTrigger value="roles">{t('tabs.roles')}</TabsTrigger>
          <TabsTrigger value="scopes">{t('tabs.scopes')}</TabsTrigger>
          <TabsTrigger value="properties">{t('tabs.properties')}</TabsTrigger>
          <TabsTrigger value="audit">{t('tabs.audit')}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">{t('profile.employmentCard')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p>
                  {t('profile.typeLabel')}{' '}
                  <b>
                    {t(`employmentTypes.${emp.employmentType}` as never, {
                      defaultValue: emp.employmentType.replace('_', ' '),
                    })}
                  </b>
                </p>
                <p>
                  {t('profile.hiredLabel')} <b>{formatDate(emp.hireDate, locale)}</b>
                </p>
                <p>
                  {t('profile.managerLabel')}{' '}
                  <b>
                    {emp.reportingManager
                      ? pickLocalized(emp.reportingManager.fullNameEn, emp.reportingManager.fullNameAr, locale)
                      : '—'}
                  </b>
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">{t('profile.placementCard')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p>
                  {t('profile.branchLabel')} <b>{displayBranch}</b>
                </p>
                <p>
                  {t('profile.deptLabel')} <b>{displayDept}</b>
                </p>
                <p>
                  {t('profile.directReportsLabel')}{' '}
                  <b>{formatInteger(emp.directReports.length, locale)}</b>
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">{t('profile.identityCard')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p>
                  {t('profile.accountLabel')}{' '}
                  <b dir={activeLink ? 'ltr' : undefined}>
                    {activeLink?.userProfile.email ?? t('list.unlinked')}
                  </b>
                </p>
                <p>
                  {t('profile.rolesLabel')}{' '}
                  <b>{formatInteger(activeLink?.userProfile.roleAssignments.length ?? 0, locale)}</b>
                </p>
                <p>
                  {t('profile.teamsLabel')}{' '}
                  <b>
                    {formatInteger(
                      emp.teamMemberships.filter((m) => m.status === 'ACTIVE').length,
                      locale,
                    )}
                  </b>
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="personal">
          <Card>
            <CardContent className="grid gap-3 p-6 text-sm sm:grid-cols-2">
              <div>
                <span className="text-muted-foreground">{t('profile.englishName')}</span>
                <p className="font-medium" dir="ltr">{emp.fullNameEn}</p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('profile.arabicName')}</span>
                <p className="font-medium" dir="rtl">{emp.fullNameAr ?? '—'}</p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('profile.workEmail')}</span>
                <p className="font-medium" dir="ltr">{emp.workEmail ?? '—'}</p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('profile.phoneMobile')}</span>
                <p className="font-medium" dir="ltr">
                  {emp.phone ?? '—'} / {emp.mobile ?? '—'}
                </p>
              </div>
              <div className="sm:col-span-2">
                <span className="text-muted-foreground">{t('app.address', { ns: 'common' })}</span>
                <p className="font-medium">{emp.addressLine ?? '—'}</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="employment">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('profile.employmentHistory')}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('profile.event')}</TableHead>
                    <TableHead>{t('profile.effectiveDate')}</TableHead>
                    <TableHead>{t('profile.statusChange')}</TableHead>
                    <TableHead>{t('profile.reason')}</TableHead>
                    <TableHead>{t('profile.recordedBy')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {emp.employmentHistory.map((h) => (
                    <TableRow key={h.id}>
                      <TableCell className="text-xs font-semibold">{h.eventType}</TableCell>
                      <TableCell className="text-xs">{formatDate(h.effectiveDate, locale)}</TableCell>
                      <TableCell className="text-xs">
                        {h.previousStatus
                          ? t(`status.${h.previousStatus}` as never, { ns: 'common', defaultValue: h.previousStatus })
                          : '—'}{' '}
                        <span className="inline-block rtl:rotate-180" aria-hidden="true">→</span>{' '}
                        {h.newStatus
                          ? t(`status.${h.newStatus}` as never, { ns: 'common', defaultValue: h.newStatus })
                          : '—'}
                      </TableCell>
                      <TableCell className="text-xs">{h.reason ?? '—'}</TableCell>
                      <TableCell className="text-xs" dir={h.recordedBy?.email ? 'ltr' : undefined}>
                        {h.recordedBy?.email ?? t('profile.systemActor')}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="org">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t('profile.branchAssignments')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {emp.branchAssignments.map((a) => (
                  <div key={a.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                    <div>
                      <p className="font-medium">
                        {pickLocalized(a.branch.nameEn, a.branch.nameAr, locale)}{' '}
                        {a.isPrimary && (
                          <span className="text-[10px] font-bold text-cobalt">
                            {t('profile.primaryBadge')}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(a.effectiveFrom, locale)}{' '}
                        <span className="inline-block rtl:rotate-180" aria-hidden="true">→</span>{' '}
                        {a.effectiveTo ? formatDate(a.effectiveTo, locale) : t('profile.present')}
                      </p>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t('profile.departmentAssignments')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {emp.departmentAssignments.map((a) => (
                  <div key={a.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                    <div>
                      <p className="font-medium">
                        {pickLocalized(a.department.nameEn, a.department.nameAr, locale)}{' '}
                        {a.isPrimary && (
                          <span className="text-[10px] font-bold text-cobalt">
                            {t('profile.primaryBadge')}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(a.effectiveFrom, locale)}{' '}
                        <span className="inline-block rtl:rotate-180" aria-hidden="true">→</span>{' '}
                        {a.effectiveTo ? formatDate(a.effectiveTo, locale) : t('profile.present')}
                      </p>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="teams">
          <Card>
            <CardContent className="space-y-2 p-4 text-sm">
              {emp.teamMemberships.length ? (
                emp.teamMemberships.map((m) => (
                  <div key={m.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                    <div>
                      <Link
                        to="/admin/teams/$id"
                        params={{ id: m.team.id }}
                        className="font-medium text-cobalt hover:underline"
                      >
                        {pickLocalized(m.team.nameEn, m.team.nameAr, locale)}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {m.roleLabel ?? t('profile.defaultMember')}
                      </p>
                    </div>
                    <StatusBadge status={m.status} />
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted-foreground">{t('profile.noTeams')}</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account">
          <Card>
            <CardContent className="space-y-2 p-6 text-sm">
              {activeLink ? (
                <>
                  <p>
                    {t('profile.emailLabel')}{' '}
                    <Link
                      to="/admin/users/$id"
                      params={{ id: activeLink.userProfile.id }}
                      className="font-medium text-cobalt hover:underline"
                      dir="ltr"
                    >
                      {activeLink.userProfile.email}
                    </Link>
                  </p>
                  <p className="flex items-center gap-2">
                    <span>{t('profile.statusLabel')}</span>
                    <StatusBadge status={activeLink.userProfile.accountStatus} />
                  </p>
                  <p>
                    {t('profile.linkedAtLabel')} {formatDateTime(activeLink.linkedAt, locale)}
                  </p>
                </>
              ) : (
                <p className="text-muted-foreground">
                  {t('profile.noUserAccountPrefix')}{' '}
                  <Link to="/admin/users" className="text-cobalt underline">
                    {t('profile.userAccountsLink')}
                  </Link>
                  .
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="roles">
          <Card>
            <CardContent className="space-y-2 p-4 text-sm">
              {activeLink?.userProfile.roleAssignments.length ? (
                activeLink.userProfile.roleAssignments.map((ra) => (
                  <div key={ra.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                    <div>
                      <p className="font-medium">{pickLocalized(ra.role.nameEn, ra.role.nameAr, locale)}</p>
                      <p className="font-mono text-xs text-muted-foreground" dir="ltr">
                        {ra.role.code}
                      </p>
                    </div>
                    <StatusBadge status={ra.status} />
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted-foreground">{t('profile.noRoles')}</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="scopes">
          <Card>
            <CardContent className="space-y-2 p-4 text-sm">
              {allScopes.length ? (
                allScopes.map((s) => (
                  <div key={s.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                    <div>
                      <p className="font-medium">
                        {pickLocalized(s.dataScope.nameEn, s.dataScope.nameAr, locale)}
                      </p>
                      <p className="text-xs text-muted-foreground" dir="ltr">
                        {s.dataScope.scopeType}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted-foreground">{t('profile.noScopes')}</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="properties">
          <Card>
            <CardContent className="space-y-2 p-4 text-sm">
              {emp.propertyAssignments.length || emp.portfolioAssignments.length ? (
                <>
                  {emp.propertyAssignments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between border-b pb-2">
                      <div>
                        <p className="font-mono text-xs font-semibold" dir="ltr">
                          {t('profile.propertyLabel', { id: p.propertyId })}
                          {p.unitId ? ` / ${t('profile.unitLabel', { id: p.unitId })}` : ''}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t(`assignments.responsibilities.${p.responsibility}` as never, {
                            defaultValue: p.responsibility,
                          })}
                        </p>
                      </div>
                      <StatusBadge status={p.status} />
                    </div>
                  ))}
                  {emp.portfolioAssignments.map((pf) => (
                    <div key={pf.id} className="flex items-center justify-between border-b pb-2">
                      <div>
                        <p className="font-medium">
                          {t('profile.portfolioLabel', {
                            name: pickLocalized(pf.portfolio.nameEn, pf.portfolio.nameAr, locale),
                          })}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t(`assignments.responsibilities.${pf.responsibility}` as never, {
                            defaultValue: pf.responsibility,
                          })}
                        </p>
                      </div>
                      <StatusBadge status={pf.status} />
                    </div>
                  ))}
                </>
              ) : (
                <p className="text-xs text-muted-foreground">{t('profile.noProperties')}</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('profile.action')}</TableHead>
                    <TableHead>{t('profile.actor')}</TableHead>
                    <TableHead>{t('profile.reason')}</TableHead>
                    <TableHead>{t('profile.when')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLogs.length ? (
                    auditLogs.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="font-mono text-xs" dir="ltr">{a.action}</TableCell>
                        <TableCell className="text-xs" dir={a.actorEmail ? 'ltr' : undefined}>
                          {a.actorEmail ?? t('profile.systemActor')}
                        </TableCell>
                        <TableCell className="text-xs">{a.reason ?? '—'}</TableCell>
                        <TableCell className="text-xs">{formatDateTime(a.createdAt, locale)}</TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={4} className="py-6 text-center text-xs text-muted-foreground">
                        {t('profile.noAudit')}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('profile.transferDialogTitle')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleTransfer} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>{t('profile.eventType')}</Label>
                <select
                  className="h-10 w-full rounded-md border px-3 text-sm"
                  value={transferForm.eventType}
                  onChange={(e) =>
                    setTransferForm({
                      ...transferForm,
                      eventType: e.target.value as 'TRANSFERRED' | 'PROMOTED',
                    })
                  }
                >
                  <option value="TRANSFERRED">{t('profile.eventTransferred')}</option>
                  <option value="PROMOTED">{t('profile.eventPromoted')}</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>{t('profile.effectiveDate')} *</Label>
                <Input
                  type="date"
                  dir="ltr"
                  required
                  value={transferForm.effectiveDate}
                  onChange={(e) => setTransferForm({ ...transferForm, effectiveDate: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>{t('profile.newBranch')} *</Label>
                <select
                  required
                  className="h-10 w-full rounded-md border px-3 text-sm"
                  value={transferForm.newBranchId}
                  onChange={(e) => setTransferForm({ ...transferForm, newBranchId: e.target.value })}
                >
                  {branches.data?.map((b) => (
                    <option key={b.id} value={b.id}>
                      {pickLocalized(b.nameEn, b.nameAr, locale)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>{t('profile.newDepartment')} *</Label>
                <select
                  required
                  className="h-10 w-full rounded-md border px-3 text-sm"
                  value={transferForm.newDepartmentId}
                  onChange={(e) => setTransferForm({ ...transferForm, newDepartmentId: e.target.value })}
                >
                  {depts.data?.map((d) => (
                    <option key={d.id} value={d.id}>
                      {pickLocalized(d.nameEn, d.nameAr, locale)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>{t('profile.newJobTitle')}</Label>
              <Input
                value={transferForm.newJobTitleEn}
                onChange={(e) => setTransferForm({ ...transferForm, newJobTitleEn: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>{t('profile.reason')} *</Label>
              <Input
                required
                value={transferForm.reason}
                onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })}
                placeholder={t('profile.reasonPlaceholder')}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTransferOpen(false)}>
                {t('app.cancel', { ns: 'common' })}
              </Button>
              <Button type="submit">{t('profile.submitTransfer')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
