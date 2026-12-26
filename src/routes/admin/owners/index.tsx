import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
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
import { formatInteger, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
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
  const { t } = useTranslation(['owners', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('directory.title')} | ${siteName}`)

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
      toast.success(t('directory.toasts.created'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const handleMerge = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await mergeOwnersFn({ data: mergeForm })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setMergeOpen(false)
      setMergeForm({ sourceOwnerId: '', targetOwnerId: '', reason: '' })
      toast.success(t('directory.toasts.merged'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const handleExport = async () => {
    try {
      const file = await exportOwnersExcelFn()
      downloadBase64File(file)
      toast.success(t('directory.toasts.exported'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const statusKeys = [
    'DRAFT',
    'PENDING_VERIFICATION',
    'ACTIVE',
    'REJECTED',
    'SUSPENDED',
    'INACTIVE',
    'ARCHIVED',
  ] as const

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('directory.title')}
        subtitle={t('directory.subtitle')}
        actions={
          <div className="flex flex-wrap gap-2">
            {hasClientPermission(adminUser, 'owners.report.export') && (
              <Button variant="outline" size="sm" onClick={handleExport} className="gap-1.5">
                <Download className="h-4 w-4" /> {t('directory.excelExport')}
              </Button>
            )}
            {hasClientPermission(adminUser, 'owners.owner.merge') && (
              <Dialog open={mergeOpen} onOpenChange={setMergeOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <GitMerge className="h-4 w-4" /> {t('directory.mergeDuplicates')}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{t('directory.mergeTitle')}</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleMerge} className="space-y-3">
                    <p className="text-xs text-amber-800">{t('directory.mergeWarning')}</p>
                    <div className="space-y-1">
                      <Label>{t('directory.mergeSourceLabel')}</Label>
                      <select
                        required
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={mergeForm.sourceOwnerId}
                        onChange={(e) => setMergeForm({ ...mergeForm, sourceOwnerId: e.target.value })}
                      >
                        <option value="">{t('directory.mergeSourcePlaceholder')}</option>
                        {(listQ.data?.items ?? []).map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.code} — {pickLocalized(o.nameEn, o.nameAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t('directory.mergeTargetLabel')}</Label>
                      <select
                        required
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={mergeForm.targetOwnerId}
                        onChange={(e) => setMergeForm({ ...mergeForm, targetOwnerId: e.target.value })}
                      >
                        <option value="">{t('directory.mergeTargetPlaceholder')}</option>
                        {(listQ.data?.items ?? []).map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.code} — {pickLocalized(o.nameEn, o.nameAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t('directory.mergeReasonLabel')}</Label>
                      <Input
                        required
                        minLength={5}
                        value={mergeForm.reason}
                        onChange={(e) => setMergeForm({ ...mergeForm, reason: e.target.value })}
                        placeholder={t('directory.mergeReasonPlaceholder')}
                      />
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setMergeOpen(false)}>
                        {t('app.cancel', { ns: 'common' })}
                      </Button>
                      <Button type="submit">{t('directory.confirmMerge')}</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
            {hasClientPermission(adminUser, 'owners.owner.create') && (
              <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-1.5">
                    <Plus className="h-4 w-4" /> {t('directory.registerOwner')}
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-xl">
                  <DialogHeader>
                    <DialogTitle>{t('directory.registerTitle')}</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleCreate} className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label>{t('directory.ownerType')}</Label>
                        <select
                          className="h-10 w-full rounded-md border px-3 text-sm"
                          value={form.ownerType}
                          onChange={(e) =>
                            setForm({ ...form, ownerType: e.target.value as typeof form.ownerType })
                          }
                        >
                          <option value="INDIVIDUAL">{t('enums.ownerType.INDIVIDUAL')}</option>
                          <option value="COMPANY">{t('enums.ownerType.COMPANY')}</option>
                          <option value="ORGANIZATION">{t('enums.ownerType.ORGANIZATION')}</option>
                          <option value="LEGAL_ENTITY">{t('enums.ownerType.LEGAL_ENTITY')}</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>{t('directory.classification')}</Label>
                        <select
                          className="h-10 w-full rounded-md border px-3 text-sm"
                          value={form.classification}
                          onChange={(e) =>
                            setForm({ ...form, classification: e.target.value as typeof form.classification })
                          }
                        >
                          <option value="RETAIL">{t('enums.classification.RETAIL')}</option>
                          <option value="HIGH_NET_WORTH">{t('enums.classification.HIGH_NET_WORTH')}</option>
                          <option value="CORPORATE">{t('enums.classification.CORPORATE')}</option>
                          <option value="INSTITUTIONAL">{t('enums.classification.INSTITUTIONAL')}</option>
                          <option value="GOVERNMENT">{t('enums.classification.GOVERNMENT')}</option>
                          <option value="FAMILY_OFFICE">{t('enums.classification.FAMILY_OFFICE')}</option>
                          <option value="DEVELOPER">{t('enums.classification.DEVELOPER')}</option>
                          <option value="OTHER">{t('enums.classification.OTHER')}</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>{t('directory.nameEn')}</Label>
                        <Input
                          dir="ltr"
                          required
                          value={form.nameEn}
                          onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>{t('directory.nameAr')}</Label>
                        <Input
                          dir="rtl"
                          required
                          value={form.nameAr}
                          onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>{t('app.email', { ns: 'common' })}</Label>
                        <Input
                          dir="ltr"
                          type="email"
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>{t('app.phone', { ns: 'common' })}</Label>
                        <Input
                          dir="ltr"
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>{t('directory.nationalIdEncrypted')}</Label>
                        <Input
                          dir="ltr"
                          value={form.nationalId}
                          onChange={(e) => setForm({ ...form, nationalId: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>{t('directory.passportEncrypted')}</Label>
                        <Input
                          dir="ltr"
                          value={form.passportNo}
                          onChange={(e) => setForm({ ...form, passportNo: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>{t('directory.taxRegEncrypted')}</Label>
                        <Input
                          dir="ltr"
                          value={form.taxRegistrationNo}
                          onChange={(e) => setForm({ ...form, taxRegistrationNo: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>{t('directory.commercialRegEncrypted')}</Label>
                        <Input
                          dir="ltr"
                          value={form.commercialRegistrationNo}
                          onChange={(e) => setForm({ ...form, commercialRegistrationNo: e.target.value })}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                        {t('app.cancel', { ns: 'common' })}
                      </Button>
                      <Button type="submit">{t('directory.saveOwner')}</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute start-3 top-2.5 h-4 w-4 text-ink-subtle" />
          <Input
            className="ps-9"
            placeholder={t('directory.searchPlaceholder')}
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
          <option value="">{t('directory.allTypes')}</option>
          <option value="INDIVIDUAL">{t('enums.ownerType.INDIVIDUAL')}</option>
          <option value="COMPANY">{t('enums.ownerType.COMPANY')}</option>
          <option value="ORGANIZATION">{t('enums.ownerType.ORGANIZATION')}</option>
          <option value="LEGAL_ENTITY">{t('enums.ownerType.LEGAL_ENTITY')}</option>
        </select>
        <select
          className="h-10 rounded-md border px-3 text-sm"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(1)
          }}
        >
          <option value="">{t('directory.allStatuses')}</option>
          {statusKeys.map((st) => (
            <option key={st} value={st}>
              {t(`status.${st}`, { ns: 'common' })}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('directory.columns.code')}</TableHead>
              <TableHead>{t('directory.columns.owner')}</TableHead>
              <TableHead>{t('directory.columns.typeClass')}</TableHead>
              <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
              <TableHead>{t('directory.columns.contact')}</TableHead>
              <TableHead>{t('directory.columns.assetsBanksDocs')}</TableHead>
              <TableHead>{t('app.actions', { ns: 'common' })}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {listQ.isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                  {t('directory.loading')}
                </TableCell>
              </TableRow>
            ) : (listQ.data?.items.length ?? 0) > 0 ? (
              listQ.data?.items.map((o) => {
                const primaryName = pickLocalized(o.nameEn, o.nameAr, locale)
                const secondaryName = locale === 'AR' ? o.nameEn : o.nameAr
                return (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-xs" dir="ltr">
                      {o.code}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-foreground">{primaryName}</p>
                      {secondaryName && secondaryName !== primaryName && (
                        <p className="text-xs text-muted-foreground">{secondaryName}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <Badge variant="outline" className="w-fit text-[10px]">
                          {t(`enums.ownerType.${o.ownerType}`, { defaultValue: o.ownerType })}
                        </Badge>
                        <span className="text-[11px] text-muted-foreground">
                          {t(`enums.classification.${o.classification}`, { defaultValue: o.classification })}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={o.status} />
                    </TableCell>
                    <TableCell className="text-xs">
                      <span dir="ltr">{o.email ?? '—'}</span>
                      <br />
                      <span dir="ltr">{o.phone ?? '—'}</span>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {formatInteger(o._count.ownerships, locale)} / {formatInteger(o._count.bankAccounts, locale)} /{' '}
                      {formatInteger(o._count.documents, locale)}
                    </TableCell>
                    <TableCell>
                      <Button asChild size="sm" variant="outline">
                        <Link to="/admin/owners/$id" params={{ id: o.id }}>
                          {t('app.open', { ns: 'common' })}
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                  {t('directory.empty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {listQ.data && listQ.data.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {t('directory.paginationSummary', {
              page: formatInteger(listQ.data.page, locale),
              totalPages: formatInteger(listQ.data.totalPages, locale),
              total: formatInteger(listQ.data.total, locale),
            })}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              {t('app.previous', { ns: 'common' })}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= listQ.data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {t('app.next', { ns: 'common' })}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
