import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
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
import { formatInteger, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { createBranchFn, getLookupsFn, listBranchesFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/organization/branches/')({
  component: BranchesListPage,
})

const BRANCH_TYPES = ['HEAD_OFFICE', 'REGIONAL', 'SALES', 'OPERATIONS', 'VIRTUAL'] as const

function BranchesListPage() {
  const { t } = useTranslation(['org', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    code: '',
    nameEn: '',
    nameAr: '',
    branchType: 'REGIONAL' as (typeof BRANCH_TYPES)[number],
    isHeadOffice: false,
    countryId: '',
    cityId: '',
    addressLine1: '',
    email: '',
    phone: '',
  })

  useLocalizedDocumentTitle(
    `${t('branches.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`,
  )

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
      setForm({
        code: '',
        nameEn: '',
        nameAr: '',
        branchType: 'REGIONAL',
        isHeadOffice: false,
        countryId: '',
        cityId: '',
        addressLine1: '',
        email: '',
        phone: '',
      })
      toast.success(t('branches.createdSuccess'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('branches.title')}
        subtitle={t('branches.subtitle')}
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-1.5">
                <Plus className="h-4 w-4" />
                {t('createBranch')}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t('createBranch')}</DialogTitle>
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
                  <Label>{t('app.type', { ns: 'common' })}</Label>
                  <select
                    className="h-10 w-full rounded-md border border-hairline-strong px-3 text-sm"
                    value={form.branchType}
                    onChange={(e) => setForm({ ...form, branchType: e.target.value as typeof form.branchType })}
                  >
                    {BRANCH_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {t(`branchTypes.${bt}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>{t('branches.nameEn')} *</Label>
                  <Input
                    dir="ltr"
                    required
                    value={form.nameEn}
                    onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t('branches.nameAr')} *</Label>
                  <Input
                    dir="rtl"
                    required
                    value={form.nameAr}
                    onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t('country')} *</Label>
                  <select
                    required
                    className="h-10 w-full rounded-md border border-hairline-strong px-3 text-sm"
                    value={form.countryId}
                    onChange={(e) => setForm({ ...form, countryId: e.target.value })}
                  >
                    <option value="">{t('app.selectOption', { ns: 'common' })}</option>
                    {lookups.data?.countries.map((c) => (
                      <option key={c.id} value={c.id}>
                        {pickLocalized(c.nameEn, c.nameAr, locale)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>{t('app.phone', { ns: 'common' })}</Label>
                  <Input
                    dir="ltr"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div className="col-span-full flex items-center justify-between rounded-lg border p-3">
                  <Label>{t('branches.headOfficeBranch')}</Label>
                  <Switch
                    checked={form.isHeadOffice}
                    onCheckedChange={(v) => setForm({ ...form, isHeadOffice: v })}
                  />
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

      <Input
        placeholder={t('branches.searchPlaceholder')}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />

      {query.data?.length ? (
        <div className="rounded-xl border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('app.code', { ns: 'common' })}</TableHead>
                <TableHead>{t('app.name', { ns: 'common' })}</TableHead>
                <TableHead>{t('app.type', { ns: 'common' })}</TableHead>
                <TableHead>{t('branches.location')}</TableHead>
                <TableHead>{t('branches.manager')}</TableHead>
                <TableHead>{t('branches.employees')}</TableHead>
                <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.map((b) => {
                const primaryName = pickLocalized(b.nameEn, b.nameAr, locale)
                const secondaryName = locale === 'AR' ? b.nameEn : b.nameAr
                return (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono text-xs font-semibold" dir="ltr">
                      {b.code}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">
                        {primaryName}
                        {b.isHeadOffice && (
                          <span className="ms-2 rounded bg-cobalt-soft px-1.5 py-0.5 text-[10px] font-bold text-tint-teal-ink">
                            {t('orgChart.hqBadge')}
                          </span>
                        )}
                      </div>
                      {secondaryName && secondaryName !== primaryName && (
                        <div className="text-xs text-muted-foreground">{secondaryName}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      {t(`branchTypes.${b.branchType}` as never, { defaultValue: b.branchType })}
                    </TableCell>
                    <TableCell className="text-xs">
                      {pickLocalized(b.country.nameEn, b.country.nameAr, locale)}
                      {b.city ? `, ${pickLocalized(b.city.nameEn, b.city.nameAr, locale)}` : ''}
                    </TableCell>
                    <TableCell className="text-xs">
                      {b.manager
                        ? pickLocalized(b.manager.fullNameEn, b.manager.fullNameAr, locale)
                        : '—'}
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatInteger(b._count.primaryEmployees, locale)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={b.status} />
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/admin/organization/branches/$id"
                        params={{ id: b.id }}
                        className="text-xs font-medium text-cobalt hover:underline"
                      >
                        {t('app.details', { ns: 'common' })}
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
          icon={<GitBranch className="h-5 w-5" />}
          title={t('branches.emptyTitle')}
          description={t('branches.emptyDescription')}
        />
      )}
    </div>
  )
}
