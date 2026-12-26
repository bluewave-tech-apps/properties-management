import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Plus, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/ui/status-badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { formatCurrency, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { getLookupsFn } from '@/modules/organization/interface/server-fns'
import { listOwnersDirectoryFn } from '@/modules/owners/interface/owners-fns'
import {
  createOwnerPayoutFn,
  listOwnerPayoutsFn,
  transitionOwnerPayoutFn,
} from '@/modules/owners/interface/financials-docs-fns'

export const Route = createFileRoute('/admin/owners/payouts')({
  component: OwnerPayoutsPage,
})

function OwnerPayoutsPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['owners', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('payouts.title')} | ${siteName}`)

  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    ownerId: '',
    currencyId: '',
    paymentMethod: 'BANK_TRANSFER' as 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'OTHER',
    requestedAmount: 1000,
    deductionsAmount: 0,
    retentionsAmount: 0,
    notes: '',
  })

  const payoutsQ = useQuery({
    queryKey: queryKeys.ownerPayouts(adminUser.activeCompanyId),
    queryFn: () => listOwnerPayoutsFn(),
  })
  const ownersQ = useQuery({
    queryKey: queryKeys.ownersList(adminUser.activeCompanyId, { page: 1, pageSize: 100 }),
    queryFn: () => listOwnersDirectoryFn({ data: { page: 1, pageSize: 100 } }),
  })
  const lookupsQ = useQuery({ queryKey: queryKeys.lookups, queryFn: () => getLookupsFn() })
  const currencies = lookupsQ.data?.currencies ?? []

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createOwnerPayoutFn({
        data: {
          ...form,
          currencyId: form.currencyId || currencies[0]?.id,
          requestedAmount: Number(form.requestedAmount),
          deductionsAmount: Number(form.deductionsAmount),
          retentionsAmount: Number(form.retentionsAmount),
          idempotencyKey: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        },
      })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setOpen(false)
      toast.success(t('payouts.toasts.created'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const transition = async (
    id: string,
    targetStatus: 'APPROVED' | 'PROCESSING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REVERSED',
    extra?: { externalReference?: string; reason?: string },
  ) => {
    try {
      await transitionOwnerPayoutFn({ data: { id, targetStatus, ...extra } })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      toast.success(
        t('payouts.toasts.statusChanged', {
          status: t(`status.${targetStatus}`, { ns: 'common', defaultValue: targetStatus }),
        }),
      )
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('payouts.title')}
        subtitle={t('payouts.subtitle')}
        actions={
          hasClientPermission(adminUser, 'owners.payout.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" /> {t('payouts.requestPayout')}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{t('payouts.createTitle')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>{t('payouts.ownerLabel')}</Label>
                      <select
                        required
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.ownerId}
                        onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
                      >
                        <option value="">{t('payouts.selectOwner')}</option>
                        {(ownersQ.data?.items ?? []).map((o) => (
                          <option key={o.id} value={o.id}>
                            {pickLocalized(o.nameEn, o.nameAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>{t('payouts.methodLabel')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.paymentMethod}
                        onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as typeof form.paymentMethod })}
                      >
                        <option value="CASH">{t('enums.paymentMethod.CASH')}</option>
                        <option value="BANK_TRANSFER">{t('enums.paymentMethod.BANK_TRANSFER')}</option>
                        <option value="CHEQUE">{t('enums.paymentMethod.CHEQUE')}</option>
                        <option value="OTHER">{t('enums.paymentMethod.OTHER')}</option>
                      </select>
                    </div>
                    <div>
                      <Label>{t('payouts.requestedAmount')}</Label>
                      <Input
                        dir="ltr"
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={form.requestedAmount}
                        onChange={(e) => setForm({ ...form, requestedAmount: Number(e.target.value) })}
                      />
                    </div>
                    <div>
                      <Label>{t('app.currency', { ns: 'common' })}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.currencyId || currencies[0]?.id || ''}
                        onChange={(e) => setForm({ ...form, currencyId: e.target.value })}
                      >
                        {currencies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>{t('payouts.deductions')}</Label>
                      <Input
                        dir="ltr"
                        type="number"
                        step="0.01"
                        min="0"
                        value={form.deductionsAmount}
                        onChange={(e) => setForm({ ...form, deductionsAmount: Number(e.target.value) })}
                      />
                    </div>
                    <div>
                      <Label>{t('payouts.retentions')}</Label>
                      <Input
                        dir="ltr"
                        type="number"
                        step="0.01"
                        min="0"
                        value={form.retentionsAmount}
                        onChange={(e) => setForm({ ...form, retentionsAmount: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                  <div>
                    <Label>{t('app.notes', { ns: 'common' })}</Label>
                    <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                      {t('app.cancel', { ns: 'common' })}
                    </Button>
                    <Button type="submit">{t('payouts.submitRequest')}</Button>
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
              <TableHead>{t('payouts.columns.payoutNo')}</TableHead>
              <TableHead>{t('payouts.columns.owner')}</TableHead>
              <TableHead>{t('payouts.columns.methodBank')}</TableHead>
              <TableHead>{t('payouts.columns.netPayable')}</TableHead>
              <TableHead>{t('payouts.columns.paid')}</TableHead>
              <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
              <TableHead>{t('app.actions', { ns: 'common' })}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(payoutsQ.data ?? []).length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                  {t('payouts.empty')}
                </TableCell>
              </TableRow>
            ) : (
              payoutsQ.data?.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs" dir="ltr">
                    {p.payoutNumber}
                  </TableCell>
                  <TableCell className="text-xs font-medium">
                    {pickLocalized(p.owner.nameEn, p.owner.nameAr, locale)}
                  </TableCell>
                  <TableCell className="text-xs">
                    <Badge variant="outline">
                      {t(`enums.paymentMethod.${p.paymentMethod}`, { defaultValue: p.paymentMethod })}
                    </Badge>
                    {p.bankAccount?.ibanMasked ? (
                      <div className="mt-1 font-mono text-[10px]" dir="ltr">
                        {p.bankAccount.ibanMasked}
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold" dir="ltr">
                    {formatCurrency(p.netPayableAmount, p.currency.code, locale)}
                  </TableCell>
                  <TableCell className="font-mono text-xs" dir="ltr">
                    {formatCurrency(p.paidAmount, p.currency.code, locale)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="flex flex-wrap gap-1.5">
                    {p.status === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'owners.payout.approve') && (
                      <Button size="sm" onClick={() => transition(p.id, 'APPROVED')}>
                        {t('payouts.actions.approve')}
                      </Button>
                    )}
                    {p.status === 'APPROVED' && hasClientPermission(adminUser, 'owners.payout.execute') && (
                      <Button size="sm" variant="outline" onClick={() => transition(p.id, 'PROCESSING')}>
                        {t('payouts.actions.process')}
                      </Button>
                    )}
                    {p.status === 'PROCESSING' && hasClientPermission(adminUser, 'owners.payout.execute') && (
                      <Button
                        size="sm"
                        onClick={() => {
                          const ref = window.prompt(t('payouts.externalRefPrompt'))
                          if (!ref) return
                          void transition(p.id, 'PAID', { externalReference: ref })
                        }}
                      >
                        {t('payouts.actions.confirmPaid')}
                      </Button>
                    )}
                    {p.status === 'PAID' && hasClientPermission(adminUser, 'owners.payout.reverse') && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const reason = window.prompt(t('payouts.reversePrompt'))
                          if (!reason) return
                          void transition(p.id, 'REVERSED', { reason })
                        }}
                      >
                        <RotateCcw className="me-1 h-3.5 w-3.5" /> {t('payouts.actions.reverse')}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
