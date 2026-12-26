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
  formatCurrency,
  formatDate,
  getSiteName,
  pickLocalized,
  translateError,
} from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { getLookupsFn } from '@/modules/organization/interface/server-fns'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { createValuationFn, listValuationsFn, reviewValuationFn } from '@/modules/properties/interface/pm-valuations-agreements-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/valuations')({
  component: ValuationsPage,
})

const VALUATION_METHODS = ['MARKET_VALUE', 'COMPARATIVE_MARKET_ANALYSIS', 'INCOME_BASED', 'COST_BASED', 'MANUAL'] as const

function ValuationsPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('valuations.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    propertyId: '',
    valuationAmount: '',
    currencyId: '',
    valuationDate: new Date().toISOString().slice(0, 10),
    method: 'MARKET_VALUE' as (typeof VALUATION_METHODS)[number],
    purpose: 'INTERNAL_REVIEW' as 'PURCHASE' | 'SALE' | 'RENTAL' | 'INSURANCE' | 'FINANCING' | 'TAX' | 'INTERNAL_REVIEW' | 'OTHER',
    appraiserName: '',
  })

  const valQ = useQuery({ queryKey: queryKeys.pmValuations(adminUser.activeCompanyId), queryFn: () => listValuationsFn({ data: {} }) })
  const propsQ = useQuery({
    queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, { pageSize: 100 }),
    queryFn: () => listPmPropertiesFn({ data: { pageSize: 100 } }),
  })
  const lookupsQ = useQuery({ queryKey: queryKeys.lookups, queryFn: () => getLookupsFn() })

  const targetLabels = t('enums.targetType', { returnObjects: true }) as Record<string, string>
  const methodLabels = t('enums.valuationMethod', { returnObjects: true }) as Record<string, string>
  const approvalLabels = t('enums.approvalStatus', { returnObjects: true }) as Record<string, string>

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createValuationFn({
        data: {
          targetType: 'PROPERTY',
          targetId: form.propertyId,
          valuationAmount: Number(form.valuationAmount),
          currencyId: form.currencyId,
          valuationDate: form.valuationDate,
          method: form.method,
          purpose: form.purpose,
          appraiserName: form.appraiserName || undefined,
        },
      })
      await queryClient.invalidateQueries({ queryKey: ['pm', 'valuations'] })
      setOpen(false)
      toast.success(t('valuations.createdToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('valuations.title')}
        subtitle={t('valuations.subtitle')}
        actions={
          hasClientPermission(adminUser, 'properties.valuation.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="gap-1.5"><Plus className="h-4 w-4" />{t('valuations.add')}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t('valuations.dialogTitle')}</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>{t('valuations.fields.property')} *</Label>
                    <select
                      required
                      className="h-10 w-full rounded-md border px-3 text-sm"
                      value={form.propertyId}
                      onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                    >
                      <option value="">{t('valuations.fields.selectProperty')}</option>
                      {propsQ.data?.items.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {pickLocalized(p.nameEn, p.nameAr, locale)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>{t('valuations.fields.amount')} *</Label>
                      <Input dir="ltr" type="number" step="0.01" min="0.01" required value={form.valuationAmount} onChange={(e) => setForm({ ...form, valuationAmount: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('valuations.fields.currency')} *</Label>
                      <select
                        dir="ltr"
                        required
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={form.currencyId}
                        onChange={(e) => setForm({ ...form, currencyId: e.target.value })}
                      >
                        <option value="">{t('valuations.fields.select')}</option>
                        {lookupsQ.data?.currencies.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t('valuations.fields.date')} *</Label>
                      <Input dir="ltr" type="date" required value={form.valuationDate} onChange={(e) => setForm({ ...form, valuationDate: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('valuations.fields.method')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={form.method}
                        onChange={(e) => setForm({ ...form, method: e.target.value as (typeof VALUATION_METHODS)[number] })}
                      >
                        {VALUATION_METHODS.map((m) => (
                          <option key={m} value={m}>{t(`enums.valuationMethod.${m}`)}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label>{t('valuations.fields.appraiserName')}</Label>
                      <Input value={form.appraiserName} onChange={(e) => setForm({ ...form, appraiserName: e.target.value })} />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                      {t('app.cancel', { ns: 'common' })}
                    </Button>
                    <Button type="submit">{t('valuations.submit')}</Button>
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
              <TableHead>{t('valuations.columns.date')}</TableHead>
              <TableHead>{t('valuations.columns.target')}</TableHead>
              <TableHead>{t('valuations.columns.amount')}</TableHead>
              <TableHead>{t('valuations.columns.method')}</TableHead>
              <TableHead>{t('valuations.columns.creator')}</TableHead>
              <TableHead>{t('valuations.columns.status')}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {(valQ.data ?? []).length > 0 ? valQ.data?.map((v) => (
              <TableRow key={v.id}>
                <TableCell className="text-xs">{formatDate(v.valuationDate, locale)}</TableCell>
                <TableCell className="text-xs">
                  {targetLabels[v.targetType] ?? v.targetType}:{' '}
                  <span dir="ltr">{v.property?.code ?? v.unit?.code}</span>
                </TableCell>
                <TableCell className="font-medium">{formatCurrency(v.valuationAmount, v.currency.code, locale)}</TableCell>
                <TableCell className="text-xs">{methodLabels[v.method] ?? v.method}</TableCell>
                <TableCell className="text-xs">{v.createdBy?.displayName ?? '—'}</TableCell>
                <TableCell>
                  <Badge variant={v.approvalStatus === 'APPROVED' ? 'default' : 'outline'}>
                    {approvalLabels[v.approvalStatus] ?? v.approvalStatus}
                  </Badge>
                </TableCell>
                <TableCell className="flex gap-1">
                  {v.approvalStatus === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'properties.valuation.approve') && (
                    <>
                      <Button
                        size="sm"
                        onClick={async () => {
                          try {
                            await reviewValuationFn({ data: { id: v.id, decision: 'APPROVE' } })
                            await queryClient.invalidateQueries({ queryKey: ['pm', 'valuations'] })
                            toast.success(t('valuations.approvedToast'))
                          } catch (err) {
                            toast.error(translateError(err, t))
                          }
                        }}
                      >
                        {t('valuations.approve')}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={async () => {
                          try {
                            await reviewValuationFn({ data: { id: v.id, decision: 'REJECT' } })
                            await queryClient.invalidateQueries({ queryKey: ['pm', 'valuations'] })
                          } catch (err) {
                            toast.error(translateError(err, t))
                          }
                        }}
                      >
                        {t('valuations.reject')}
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                  {t('valuations.empty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
