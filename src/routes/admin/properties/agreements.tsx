import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import {
  formatDate,
  getSiteName,
  pickLocalized,
  translateError,
} from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { listBranchesFn } from '@/modules/organization/interface/server-fns'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import {
  createManagementAgreementFn,
  listManagementAgreementsFn,
  reviewAgreementFn,
  terminateAgreementFn,
} from '@/modules/properties/interface/pm-valuations-agreements-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/agreements')({
  component: ManagementAgreementsPage,
})

function ManagementAgreementsPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('agreements.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    branchId: '',
    propertyId: '',
    titleEn: '',
    titleAr: '',
    isExclusive: true,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
  })

  const listQ = useQuery({ queryKey: queryKeys.pmAgreements(adminUser.activeCompanyId), queryFn: () => listManagementAgreementsFn({ data: {} }) })
  const branchesQ = useQuery({ queryKey: queryKeys.branches(adminUser.activeCompanyId), queryFn: () => listBranchesFn({ data: {} }) })
  const propsQ = useQuery({
    queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, { pageSize: 100 }),
    queryFn: () => listPmPropertiesFn({ data: { pageSize: 100 } }),
  })

  const statusLabels = t('enums.agreementStatus', { returnObjects: true }) as Record<string, string>
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['pm', 'agreements'] })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createManagementAgreementFn({
        data: {
          branchId: form.branchId,
          titleEn: form.titleEn,
          titleAr: form.titleAr,
          isExclusive: form.isExclusive,
          startDate: form.startDate,
          endDate: form.endDate,
          scopes: [{ targetType: 'PROPERTY', targetId: form.propertyId }],
        },
      })
      await refresh()
      setOpen(false)
      toast.success(t('agreements.createdToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('agreements.title')}
        subtitle={t('agreements.subtitle')}
        actions={
          hasClientPermission(adminUser, 'properties.agreement.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="gap-1.5"><Plus className="h-4 w-4" />{t('agreements.add')}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t('agreements.dialogTitle')}</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>{t('agreements.fields.branch')} *</Label>
                      <select
                        required
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={form.branchId}
                        onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                      >
                        <option value="">{t('agreements.fields.selectBranch')}</option>
                        {branchesQ.data?.map((b) => (
                          <option key={b.id} value={b.id}>{pickLocalized(b.nameEn, b.nameAr, locale)}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t('agreements.fields.property')} *</Label>
                      <select
                        required
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={form.propertyId}
                        onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                      >
                        <option value="">{t('agreements.fields.selectProperty')}</option>
                        {propsQ.data?.items.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} — {pickLocalized(p.nameEn, p.nameAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t('agreements.fields.titleEn')} *</Label>
                      <Input dir="ltr" required value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('agreements.fields.titleAr')} *</Label>
                      <Input dir="rtl" required value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('agreements.fields.startDate')} *</Label>
                      <Input dir="ltr" type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('agreements.fields.endDate')} *</Label>
                      <Input dir="ltr" type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={form.isExclusive} onChange={(e) => setForm({ ...form, isExclusive: e.target.checked })} />
                    {t('agreements.fields.exclusiveHelp')}
                  </label>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                      {t('app.cancel', { ns: 'common' })}
                    </Button>
                    <Button type="submit">{t('agreements.submit')}</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('agreements.columns.number')}</TableHead>
              <TableHead>{t('agreements.columns.title')}</TableHead>
              <TableHead>{t('agreements.columns.branch')}</TableHead>
              <TableHead>{t('agreements.columns.period')}</TableHead>
              <TableHead>{t('agreements.columns.exclusive')}</TableHead>
              <TableHead>{t('agreements.columns.status')}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {(listQ.data ?? []).length > 0 ? listQ.data?.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="font-mono text-xs" dir="ltr">{a.agreementNumber}</TableCell>
                <TableCell className="font-medium">{pickLocalized(a.titleEn, a.titleAr, locale)}</TableCell>
                <TableCell className="text-xs">{pickLocalized(a.branch.nameEn, a.branch.nameAr, locale)}</TableCell>
                <TableCell className="text-xs">
                  {formatDate(a.startDate, locale)}
                  {' '}<span className="inline-block rtl:rotate-180">→</span>{' '}
                  {formatDate(a.endDate, locale)}
                </TableCell>
                <TableCell className="text-xs">
                  {a.isExclusive ? t('app.yes', { ns: 'common' }) : t('app.no', { ns: 'common' })}
                </TableCell>
                <TableCell>
                  <Badge variant={a.status === 'ACTIVE' ? 'default' : 'outline'}>
                    {statusLabels[a.status] ?? a.status}
                  </Badge>
                </TableCell>
                <TableCell className="flex gap-1">
                  {a.status === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'properties.agreement.approve') && (
                    <Button
                      size="sm"
                      onClick={async () => {
                        try {
                          await reviewAgreementFn({ data: { id: a.id, decision: 'APPROVE' } })
                          await refresh()
                          toast.success(t('agreements.approvedToast'))
                        } catch (err) {
                          toast.error(translateError(err, t))
                        }
                      }}
                    >
                      {t('agreements.approve')}
                    </Button>
                  )}
                  {a.status === 'ACTIVE' && hasClientPermission(adminUser, 'properties.agreement.terminate') && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={async () => {
                        try {
                          await terminateAgreementFn({ data: { id: a.id, reason: t('agreements.terminateReason') } })
                          await refresh()
                          toast.success(t('agreements.terminatedToast'))
                        } catch (err) {
                          toast.error(translateError(err, t))
                        }
                      }}
                    >
                      {t('agreements.terminate')}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                  {t('agreements.empty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
