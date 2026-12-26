import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Plus, Layers } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { EmptyState } from '@/components/ui/empty-state'
import { formatInteger, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { createDepartmentFn, listBranchesFn, listDepartmentsFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/departments/')({
  component: DepartmentsPage,
})

function DepartmentsPage() {
  const { t } = useTranslation(['org', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    code: '',
    nameEn: '',
    nameAr: '',
    parentDepartmentId: '',
    branchId: '',
    description: '',
  })

  useLocalizedDocumentTitle(
    `${t('departments.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`,
  )

  const query = useQuery({
    queryKey: queryKeys.departments(adminUser.activeCompanyId),
    queryFn: () => listDepartmentsFn({ data: {} }),
  })
  const branches = useQuery({
    queryKey: queryKeys.branches(adminUser.activeCompanyId),
    queryFn: () => listBranchesFn({ data: {} }),
  })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createDepartmentFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['org', 'departments'] })
      setOpen(false)
      setForm({ code: '', nameEn: '', nameAr: '', parentDepartmentId: '', branchId: '', description: '' })
      toast.success(t('departments.createdSuccess'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('departments.title')}
        subtitle={t('departments.subtitle')}
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-1.5">
                <Plus className="h-4 w-4" />
                {t('createDepartment')}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t('createDepartment')}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t('app.code', { ns: 'common' })} *</Label>
                  <Input
                    dir="ltr"
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t('departments.parentDepartment')}</Label>
                  <select
                    className="h-10 w-full rounded-md border border-hairline-strong px-3 text-sm"
                    value={form.parentDepartmentId}
                    onChange={(e) => setForm({ ...form, parentDepartmentId: e.target.value })}
                  >
                    <option value="">{t('departments.noneRoot')}</option>
                    {query.data?.map((d) => (
                      <option key={d.id} value={d.id}>
                        {'— '.repeat(d.depth)}
                        {pickLocalized(d.nameEn, d.nameAr, locale)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>{t('departments.nameEn')} *</Label>
                  <Input
                    dir="ltr"
                    required
                    value={form.nameEn}
                    onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t('departments.nameAr')} *</Label>
                  <Input
                    dir="rtl"
                    required
                    value={form.nameAr}
                    onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>{t('departments.branchScope')}</Label>
                  <select
                    className="h-10 w-full rounded-md border border-hairline-strong px-3 text-sm"
                    value={form.branchId}
                    onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                  >
                    <option value="">{t('departments.companyWide')}</option>
                    {branches.data?.map((b) => (
                      <option key={b.id} value={b.id}>
                        {pickLocalized(b.nameEn, b.nameAr, locale)}
                      </option>
                    ))}
                  </select>
                </div>
                <DialogFooter className="col-span-full">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    {t('app.cancel', { ns: 'common' })}
                  </Button>
                  <Button type="submit">{t('app.create', { ns: 'common' })}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {query.data?.length ? (
        <div className="divide-y divide-border rounded-xl border border-border bg-surface">
          {query.data.map((d) => {
            const primaryName = pickLocalized(d.nameEn, d.nameAr, locale)
            const secondaryName = locale === 'AR' ? d.nameEn : d.nameAr
            return (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-3"
                style={{ paddingInlineStart: `${16 + d.depth * 24}px` }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="rounded bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-semibold text-tint-teal-ink"
                    dir="ltr"
                  >
                    {d.code}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {primaryName}{' '}
                      {secondaryName && secondaryName !== primaryName && (
                        <span className="text-xs font-normal text-muted-foreground">({secondaryName})</span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {d.branch
                        ? t('departments.branchLabel', {
                            name: pickLocalized(d.branch.nameEn, d.branch.nameAr, locale),
                          })
                        : t('departments.companyWide')}
                      {d.manager
                        ? ` · ${t('departments.managerLabel', {
                            name: pickLocalized(d.manager.fullNameEn, d.manager.fullNameAr, locale),
                          })}`
                        : ''}
                      {` · ${t('departments.employeesCount', {
                        count: formatInteger(d._count.primaryEmployees, locale),
                      })}`}
                    </p>
                  </div>
                </div>
                <StatusBadge status={d.status} />
              </div>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Layers className="h-5 w-5" />}
          title={t('departments.emptyTitle')}
          description={t('departments.emptyDescription')}
        />
      )}
    </div>
  )
}
