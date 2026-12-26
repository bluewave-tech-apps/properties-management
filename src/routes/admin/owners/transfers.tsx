import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Plus, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/ui/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { hasClientPermission } from '@/components/ui/permission-gate'
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatPercent,
  getSiteName,
  pickLocalized,
  translateError,
} from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { listOwnersDirectoryFn } from '@/modules/owners/interface/owners-fns'
import { listOwnershipRegistryFn } from '@/modules/owners/interface/ownership-fns'
import {
  advanceOwnershipTransferFn,
  createOwnershipTransferFn,
  listOwnershipTransfersFn,
  reverseCompletedTransferFn,
} from '@/modules/owners/interface/transfers-agreements-fns'

export const Route = createFileRoute('/admin/owners/transfers')({
  component: OwnershipTransfersPage,
})

function OwnershipTransfersPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['owners', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('transfers.title')} | ${siteName}`)

  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    transferType: 'PARTIAL_TRANSFER' as
      | 'FULL_TRANSFER'
      | 'PARTIAL_TRANSFER'
      | 'SALE'
      | 'INHERITANCE'
      | 'GIFT'
      | 'LEGAL_SETTLEMENT'
      | 'OWNERSHIP_CORRECTION'
      | 'COMPANY_RESTRUCTURING',
    propertyId: '',
    fromOwnershipId: '',
    toOwnerId: '',
    transferredPercentage: 25,
    effectiveDate: new Date().toISOString().slice(0, 10),
    transferPrice: '',
    reason: '',
  })

  const trfQ = useQuery({
    queryKey: queryKeys.ownershipTransfers(adminUser.activeCompanyId),
    queryFn: () => listOwnershipTransfersFn(),
  })
  const propsQ = useQuery({
    queryKey: queryKeys.pmProperties(adminUser.activeCompanyId),
    queryFn: () => listPmPropertiesFn({ data: { page: 1, pageSize: 100 } }),
  })
  const ownersQ = useQuery({
    queryKey: queryKeys.ownersList(adminUser.activeCompanyId, { page: 1, pageSize: 100 }),
    queryFn: () => listOwnersDirectoryFn({ data: { page: 1, pageSize: 100 } }),
  })
  const regQ = useQuery({
    queryKey: queryKeys.ownershipRegistry(adminUser.activeCompanyId, { includeHistory: false }),
    queryFn: () => listOwnershipRegistryFn({ data: { includeHistory: false } }),
  })

  const activeShares = (regQ.data ?? []).flatMap((g) =>
    g.shares
      .filter((s) => s.isActive)
      .map((s) => ({
        ...s,
        propertyId: g.propertyId,
        targetLabelEn: g.targetLabelEn,
        targetLabelAr: g.targetLabelAr,
      })),
  )

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const src = activeShares.find((s) => s.id === form.fromOwnershipId)
      await createOwnershipTransferFn({
        data: {
          transferType: form.transferType,
          scopeLevel: (src?.scopeLevel as 'PROPERTY' | 'BUILDING' | 'UNIT') ?? 'PROPERTY',
          propertyId: src?.propertyId ?? form.propertyId,
          effectiveDate: form.effectiveDate,
          transferPrice: form.transferPrice ? Number(form.transferPrice) : null,
          idempotencyKey: `trf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          reason: form.reason || null,
          lines: [
            {
              fromOwnerId: src?.owner.id ?? null,
              fromOwnershipId: src?.id ?? null,
              toOwnerId: form.toOwnerId,
              rightType: (src?.rightType as 'LEGAL_OWNERSHIP') ?? 'LEGAL_OWNERSHIP',
              transferredPercentage: Number(form.transferredPercentage),
            },
          ],
        },
      })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setOpen(false)
      toast.success(t('transfers.toasts.created'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const advance = async (
    id: string,
    targetStatus: 'OWNERSHIP_VERIFICATION' | 'DOCUMENT_REVIEW' | 'PENDING_APPROVAL' | 'APPROVED' | 'EXECUTED' | 'COMPLETED',
  ) => {
    try {
      await advanceOwnershipTransferFn({ data: { id, targetStatus } })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      toast.success(
        t('transfers.toasts.statusChanged', {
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
        title={t('transfers.title')}
        subtitle={t('transfers.subtitle')}
        actions={
          hasClientPermission(adminUser, 'owners.transfer.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" /> {t('transfers.newRequest')}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>{t('transfers.createTitle')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>{t('transfers.transferType')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.transferType}
                        onChange={(e) => setForm({ ...form, transferType: e.target.value as typeof form.transferType })}
                      >
                        <option value="PARTIAL_TRANSFER">{t('enums.transferType.PARTIAL_TRANSFER')}</option>
                        <option value="FULL_TRANSFER">{t('enums.transferType.FULL_TRANSFER')}</option>
                        <option value="SALE">{t('enums.transferType.SALE')}</option>
                        <option value="INHERITANCE">{t('enums.transferType.INHERITANCE')}</option>
                        <option value="GIFT">{t('enums.transferType.GIFT')}</option>
                        <option value="LEGAL_SETTLEMENT">{t('enums.transferType.LEGAL_SETTLEMENT')}</option>
                        <option value="OWNERSHIP_CORRECTION">{t('enums.transferType.OWNERSHIP_CORRECTION')}</option>
                        <option value="COMPANY_RESTRUCTURING">{t('enums.transferType.COMPANY_RESTRUCTURING')}</option>
                      </select>
                    </div>
                    <div>
                      <Label>{t('transfers.sourceShare')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.fromOwnershipId}
                        onChange={(e) => setForm({ ...form, fromOwnershipId: e.target.value })}
                      >
                        <option value="">{t('transfers.selectShare')}</option>
                        {activeShares.map((s) => (
                          <option key={s.id} value={s.id}>
                            {pickLocalized(s.owner.nameEn, s.owner.nameAr, locale)} ({formatPercent(s.ownershipPercentage, locale, 2)}) —{' '}
                            {pickLocalized(s.targetLabelEn, s.targetLabelAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    {!form.fromOwnershipId && (
                      <div className="sm:col-span-2">
                        <Label>{t('transfers.propertyLabel')}</Label>
                        <select
                          required
                          className="h-10 w-full rounded-md border px-2 text-sm"
                          value={form.propertyId}
                          onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                        >
                          <option value="">{t('transfers.selectProperty')}</option>
                          {(propsQ.data?.items ?? []).map((p) => (
                            <option key={p.id} value={p.id}>
                              {pickLocalized(p.nameEn, p.nameAr, locale)}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <Label>{t('transfers.recipientLabel')}</Label>
                      <select
                        required
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.toOwnerId}
                        onChange={(e) => setForm({ ...form, toOwnerId: e.target.value })}
                      >
                        <option value="">{t('transfers.selectRecipient')}</option>
                        {(ownersQ.data?.items ?? []).map((o) => (
                          <option key={o.id} value={o.id}>
                            {pickLocalized(o.nameEn, o.nameAr, locale)} ({o.code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>{t('transfers.transferredPct')}</Label>
                      <Input
                        dir="ltr"
                        type="number"
                        step="0.01"
                        min="0.01"
                        max="100"
                        required
                        value={form.transferredPercentage}
                        onChange={(e) => setForm({ ...form, transferredPercentage: Number(e.target.value) })}
                      />
                    </div>
                    <div>
                      <Label>{t('transfers.effectiveDate')}</Label>
                      <Input
                        dir="ltr"
                        type="date"
                        required
                        value={form.effectiveDate}
                        onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>{t('transfers.transferPrice')}</Label>
                      <Input
                        dir="ltr"
                        type="number"
                        step="0.01"
                        min="0"
                        value={form.transferPrice}
                        onChange={(e) => setForm({ ...form, transferPrice: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <Label>{t('transfers.reasonLabel')}</Label>
                    <Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                      {t('app.cancel', { ns: 'common' })}
                    </Button>
                    <Button type="submit">{t('transfers.createRequest')}</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="space-y-4">
        {(trfQ.data ?? []).length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-10 text-center text-sm text-muted-foreground">
            {t('transfers.empty')}
          </div>
        ) : (
          trfQ.data?.map((tr) => (
            <Card key={tr.id}>
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                  <span>
                    <span className="font-mono text-sm" dir="ltr">
                      {tr.transferNumber}
                    </span>{' '}
                    · {pickLocalized(tr.property.nameEn, tr.property.nameAr, locale)}
                    <Badge variant="outline" className="ms-2 text-[10px]">
                      {t(`enums.transferType.${tr.transferType}`, { defaultValue: tr.transferType })}
                    </Badge>
                  </span>
                  <StatusBadge status={tr.status} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-4 text-foreground/80">
                  <span>
                    {t('transfers.effectiveMeta')}{' '}
                    <strong className="font-mono">{formatDate(tr.effectiveDate, locale)}</strong>
                  </span>
                  {tr.transferPrice != null && (
                    <span>
                      {t('transfers.priceMeta')}{' '}
                      <strong className="font-mono" dir="ltr">
                        {tr.currency?.code
                          ? formatCurrency(tr.transferPrice, tr.currency.code, locale)
                          : formatNumber(tr.transferPrice, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </strong>
                    </span>
                  )}
                  <Badge variant="outline">
                    {tr.preserveActiveLeases ? t('transfers.activeLeasesPreserved') : t('transfers.leaseReview')}
                  </Badge>
                  <Badge variant="outline">
                    {tr.liabilitiesExcluded ? t('transfers.priorLiabilitiesExcluded') : t('transfers.assumesLiabilities')}
                  </Badge>
                </div>

                <div className="grid gap-2 md:grid-cols-2">
                  {tr.details.map((d) => (
                    <div key={d.id} className="flex items-center justify-between rounded-lg border border-border bg-surface-subtle/40 p-3">
                      <div>
                        <p className="text-[11px] text-muted-foreground">{t('transfers.before')}</p>
                        <p className="font-semibold">
                          {d.fromOwner
                            ? pickLocalized(d.fromOwner.nameEn, d.fromOwner.nameAr, locale)
                            : t('transfers.newIssue')}
                        </p>
                        <p className="font-mono">
                          {d.beforePercentage != null ? (
                            <>
                              <span dir="ltr">{formatPercent(d.beforePercentage, locale, 2)}</span>{' '}
                              <span className="inline-block rtl:rotate-180">→</span>{' '}
                              <span dir="ltr">{formatPercent(d.afterPercentage, locale, 2)}</span>
                            </>
                          ) : (
                            '—'
                          )}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-cobalt rtl:rotate-180" />
                      <div className="text-end">
                        <p className="text-[11px] text-muted-foreground">
                          {t('transfers.recipientMeta', {
                            percent: formatPercent(d.transferredPercentage, locale, 2),
                          })}
                        </p>
                        <p className="font-semibold text-tint-teal-ink">
                          {pickLocalized(d.toOwner.nameEn, d.toOwner.nameAr, locale)}
                        </p>
                        <p className="font-mono">
                          {t(`enums.rightType.${d.rightType}`, { defaultValue: d.rightType })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  {tr.status === 'DRAFT' && hasClientPermission(adminUser, 'owners.transfer.review') && (
                    <Button size="sm" variant="outline" onClick={() => advance(tr.id, 'OWNERSHIP_VERIFICATION')}>
                      {t('transfers.actions.startVerification')}
                    </Button>
                  )}
                  {tr.status === 'OWNERSHIP_VERIFICATION' && hasClientPermission(adminUser, 'owners.transfer.review') && (
                    <Button size="sm" variant="outline" onClick={() => advance(tr.id, 'DOCUMENT_REVIEW')}>
                      {t('transfers.actions.documentReview')}
                    </Button>
                  )}
                  {tr.status === 'DOCUMENT_REVIEW' && hasClientPermission(adminUser, 'owners.transfer.review') && (
                    <Button size="sm" variant="outline" onClick={() => advance(tr.id, 'PENDING_APPROVAL')}>
                      {t('transfers.actions.submitForApproval')}
                    </Button>
                  )}
                  {tr.status === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'owners.transfer.approve') && (
                    <Button size="sm" onClick={() => advance(tr.id, 'APPROVED')}>
                      {t('transfers.actions.approveTransfer')}
                    </Button>
                  )}
                  {tr.status === 'APPROVED' && hasClientPermission(adminUser, 'owners.transfer.execute') && (
                    <Button
                      size="sm"
                      onClick={() => {
                        if (window.confirm(t('transfers.confirmExecute'))) void advance(tr.id, 'EXECUTED')
                      }}
                    >
                      {t('transfers.actions.executeAtomically')}
                    </Button>
                  )}
                  {tr.status === 'EXECUTED' && hasClientPermission(adminUser, 'owners.transfer.execute') && (
                    <Button size="sm" onClick={() => advance(tr.id, 'COMPLETED')}>
                      {t('transfers.actions.markCompleted')}
                    </Button>
                  )}
                  {tr.status === 'COMPLETED' && hasClientPermission(adminUser, 'owners.transfer.reverse') && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        const reason = window.prompt(t('transfers.reversePrompt'))
                        if (!reason) return
                        try {
                          await reverseCompletedTransferFn({
                            data: { transferId: tr.id, reason, effectiveDate: new Date().toISOString().slice(0, 10) },
                          })
                          await qc.invalidateQueries({ queryKey: ['owners'] })
                          toast.success(t('transfers.toasts.reversed'))
                        } catch (err) {
                          toast.error(translateError(err, t))
                        }
                      }}
                    >
                      <RotateCcw className="me-1 h-3.5 w-3.5" /> {t('transfers.actions.reverseTransfer')}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
