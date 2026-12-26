import { useState } from 'react'
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { createEmployeeFn, listEmployeesFn } from '@/modules/employees/interface/server-fns'
import { listBranchesFn, listDepartmentsFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/employees/new')({
  component: CreateEmployeePage,
})

const EMPLOYMENT_TYPES = [
  'FULL_TIME',
  'PART_TIME',
  'CONTRACT',
  'TEMPORARY',
  'CONSULTANT',
  'COMMISSION_BASED',
] as const

function CreateEmployeePage() {
  const { t } = useTranslation(['employees', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const { adminUser } = Route.useRouteContext()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  useLocalizedDocumentTitle(
    `${t('new.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`,
  )

  const branches = useQuery({
    queryKey: queryKeys.branches(adminUser.activeCompanyId),
    queryFn: () => listBranchesFn({ data: {} }),
  })
  const depts = useQuery({
    queryKey: queryKeys.departments(adminUser.activeCompanyId),
    queryFn: () => listDepartmentsFn({ data: {} }),
  })
  const managers = useQuery({
    queryKey: queryKeys.employees(adminUser.activeCompanyId, { status: 'ACTIVE' }),
    queryFn: () => listEmployeesFn({ data: { status: 'ACTIVE', pageSize: 100 } }),
  })

  const [form, setForm] = useState({
    employeeNumber: '',
    firstNameEn: '',
    lastNameEn: '',
    firstNameAr: '',
    lastNameAr: '',
    workEmail: '',
    phone: '',
    mobile: '',
    primaryBranchId: '',
    primaryDepartmentId: '',
    jobTitleEn: '',
    jobTitleAr: '',
    employmentType: 'FULL_TIME' as (typeof EMPLOYMENT_TYPES)[number],
    hireDate: new Date().toISOString().slice(0, 10),
    reportingManagerId: '',
  })
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const emp = await createEmployeeFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['employees'] })
      toast.success(
        t('new.createdSuccess', {
          number: emp.employeeNumber,
          status: t(`status.${emp.status}`, { ns: 'common' }),
        }),
      )
      await navigate({ to: '/admin/employees/$id', params: { id: emp.id } })
    } catch (err) {
      toast.error(translateError(err, t))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title={t('new.title')}
        subtitle={t('new.subtitle')}
        actions={
          <Button variant="outline" asChild>
            <Link to="/admin/employees">{t('app.cancel', { ns: 'common' })}</Link>
          </Button>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('new.section1Title')}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t('new.employeeNumberLabel')} *</Label>
              <Input
                dir="ltr"
                required
                placeholder={t('new.employeeNumberPlaceholder')}
                value={form.employeeNumber}
                onChange={(e) => setForm({ ...form, employeeNumber: e.target.value.toUpperCase() })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.workEmail')}</Label>
              <Input
                type="email"
                dir="ltr"
                value={form.workEmail}
                onChange={(e) => setForm({ ...form, workEmail: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.firstNameEn')} *</Label>
              <Input
                dir="ltr"
                required
                value={form.firstNameEn}
                onChange={(e) => setForm({ ...form, firstNameEn: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.lastNameEn')} *</Label>
              <Input
                dir="ltr"
                required
                value={form.lastNameEn}
                onChange={(e) => setForm({ ...form, lastNameEn: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.firstNameAr')}</Label>
              <Input
                dir="rtl"
                value={form.firstNameAr}
                onChange={(e) => setForm({ ...form, firstNameAr: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.lastNameAr')}</Label>
              <Input
                dir="rtl"
                value={form.lastNameAr}
                onChange={(e) => setForm({ ...form, lastNameAr: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('app.phone', { ns: 'common' })}</Label>
              <Input
                dir="ltr"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.mobile')}</Label>
              <Input
                dir="ltr"
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('new.section2Title')}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t('new.primaryBranch')} *</Label>
              <select
                required
                className="h-10 w-full rounded-md border border-hairline-strong px-3 text-sm"
                value={form.primaryBranchId}
                onChange={(e) => setForm({ ...form, primaryBranchId: e.target.value })}
              >
                <option value="">{t('new.selectBranch')}</option>
                {branches.data?.map((b) => (
                  <option key={b.id} value={b.id}>
                    {pickLocalized(b.nameEn, b.nameAr, locale)} ({b.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.primaryDepartment')} *</Label>
              <select
                required
                className="h-10 w-full rounded-md border border-hairline-strong px-3 text-sm"
                value={form.primaryDepartmentId}
                onChange={(e) => setForm({ ...form, primaryDepartmentId: e.target.value })}
              >
                <option value="">{t('new.selectDepartment')}</option>
                {depts.data?.map((d) => (
                  <option key={d.id} value={d.id}>
                    {'— '.repeat(d.depth)}
                    {pickLocalized(d.nameEn, d.nameAr, locale)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.jobTitleEn')} *</Label>
              <Input
                dir="ltr"
                required
                value={form.jobTitleEn}
                onChange={(e) => setForm({ ...form, jobTitleEn: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.jobTitleAr')}</Label>
              <Input
                dir="rtl"
                value={form.jobTitleAr}
                onChange={(e) => setForm({ ...form, jobTitleAr: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('new.employmentType')}</Label>
              <select
                className="h-10 w-full rounded-md border border-hairline-strong px-3 text-sm"
                value={form.employmentType}
                onChange={(e) => setForm({ ...form, employmentType: e.target.value as typeof form.employmentType })}
              >
                {EMPLOYMENT_TYPES.map((et) => (
                  <option key={et} value={et}>
                    {t(`employmentTypes.${et}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>{t('hireDate')} *</Label>
              <Input
                type="date"
                dir="ltr"
                required
                value={form.hireDate}
                onChange={(e) => setForm({ ...form, hireDate: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t('manager')}</Label>
              <select
                className="h-10 w-full rounded-md border border-hairline-strong px-3 text-sm"
                value={form.reportingManagerId}
                onChange={(e) => setForm({ ...form, reportingManagerId: e.target.value })}
              >
                <option value="">{t('app.none', { ns: 'common' })}</option>
                {managers.data?.items.map((m) => (
                  <option key={m.id} value={m.id}>
                    {pickLocalized(m.fullNameEn, m.fullNameAr, locale)} —{' '}
                    {pickLocalized(m.jobTitleEn, m.jobTitleAr, locale)}
                  </option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => navigate({ to: '/admin/employees' })}>
            {t('app.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? t('app.saving', { ns: 'common' }) : t('new.saveEmployee')}
          </Button>
        </div>
      </form>
    </div>
  )
}
