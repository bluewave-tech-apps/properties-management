import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, Plus } from 'lucide-react'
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
import { formatDate, formatInteger, formatPercent, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { listBranchesFn } from '@/modules/organization/interface/server-fns'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { listOwnersDirectoryFn } from '@/modules/owners/interface/owners-fns'
import {
  approveAgreementVersionFn,
  createAgreementVersionFn,
  createOwnerAgreementFn,
  listOwnerAgreementsFn,
  terminateOwnerAgreementFn,
} from '@/modules/owners/interface/transfers-agreements-fns'

export const Route = createFileRoute('/admin/owners/agreements')({
  component: OwnerAgreementsPage,
})

function OwnerAgreementsPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['owners', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('agreements.title')} | ${siteName}`)

  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    branchId: '',
    agreementType: 'OWNER_FINANCIAL' as 'PROPERTY_MANAGEMENT' | 'OWNER_FINANCIAL' | 'JOINT_OWNERSHIP' | 'SPECIAL_AUTHORIZATION',
    titleEn: '',
    titleAr: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '2027-12-31',
    propertyId: '',
    ownerId: '',
    distMethod: 'FIXED_PERCENTAGE' as const,
    distPct: 50,
  })

  const agrQ = useQuery({
    queryKey: queryKeys.ownerAgreements(adminUser.activeCompanyId),
    queryFn: () => listOwnerAgreementsFn(),
  })
  const branchesQ = useQuery({
    queryKey: queryKeys.branches(adminUser.activeCompanyId),
    queryFn: () => listBranchesFn({ data: {} }),
  })
  const propsQ = useQuery({
    queryKey: queryKeys.pmProperties(adminUser.activeCompanyId),
    queryFn: () => listPmPropertiesFn({ data: { page: 1, pageSize: 100 } }),
  })
  const ownersQ = useQuery({
    queryKey: queryKeys.ownersList(adminUser.activeCompanyId, { page: 1, pageSize: 100 }),
    queryFn: () => listOwnersDirectoryFn({ data: { page: 1, pageSize: 100 } }),
  })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const branchId = form.branchId || branchesQ.data?.[0]?.id
      if (!branchId) {
        toast.error(t('agreements.toasts.selectBranch'))
        return
      }
      await createOwnerAgreementFn({
        data: {
          branchId,
          agreementType: form.agreementType,
          titleEn: form.titleEn,
          titleAr: form.titleAr,
          startDate: form.startDate,
          endDate: form.endDate,
          propertyId: form.propertyId || undefined,
          ownerIds: [form.ownerId],
          distributionRules: [
            {
              ownerId: form.ownerId,
              category: 'RENTAL_INCOME',
              method: form.distMethod,
              fixedPercentage: Number(form.distPct),
              priorityOrder: 1,
            },
          ],
        },
      })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setOpen(false)
      toast.success(t('agreements.toasts.created'))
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
          hasClientPermission(adminUser, 'owners.agreement.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" /> {t('agreements.newAgreement')}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>{t('agreements.createTitle')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>{t('agreements.agreementType')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.agreementType}
                        onChange={(e) => setForm({ ...form, agreementType: e.target.value as typeof form.agreementType })}
                      >
                        <option value="PROPERTY_MANAGEMENT">{t('enums.agreementType.PROPERTY_MANAGEMENT')}</option>
                        <option value="OWNER_FINANCIAL">{t('enums.agreementType.OWNER_FINANCIAL')}</option>
                        <option value="JOINT_OWNERSHIP">{t('enums.agreementType.JOINT_OWNERSHIP')}</option>
                        <option value="SPECIAL_AUTHORIZATION">{t('enums.agreementType.SPECIAL_AUTHORIZATION')}</option>
                      </select>
                    </div>
                    <div>
                      <Label>{t('agreements.branchLabel')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.branchId || branchesQ.data?.[0]?.id || ''}
                        onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                      >
                        {(branchesQ.data ?? []).map((b) => (
                          <option key={b.id} value={b.id}>
                            {pickLocalized(b.nameEn, b.nameAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>{t('agreements.titleEn')}</Label>
                      <Input
                        dir="ltr"
                        required
                        value={form.titleEn}
                        onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>{t('agreements.titleAr')}</Label>
                      <Input
                        dir="rtl"
                        required
                        value={form.titleAr}
                        onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>{t('agreements.startDate')}</Label>
                      <Input
                        dir="ltr"
                        type="date"
                        required
                        value={form.startDate}
                        onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>{t('agreements.endDate')}</Label>
                      <Input
                        dir="ltr"
                        type="date"
                        required
                        value={form.endDate}
                        onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>{t('agreements.ownerParty')}</Label>
                      <select
                        required
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.ownerId}
                        onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
                      >
                        <option value="">{t('agreements.selectOwner')}</option>
                        {(ownersQ.data?.items ?? []).map((o) => (
                          <option key={o.id} value={o.id}>
                            {pickLocalized(o.nameEn, o.nameAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>{t('agreements.propertyScope')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.propertyId}
                        onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                      >
                        <option value="">{t('app.optional', { ns: 'common' })}</option>
                        {(propsQ.data?.items ?? []).map((p) => (
                          <option key={p.id} value={p.id}>
                            {pickLocalized(p.nameEn, p.nameAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>{t('agreements.distributionMethod')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.distMethod}
                        onChange={(e) => setForm({ ...form, distMethod: e.target.value as typeof form.distMethod })}
                      >
                        <option value="OWNERSHIP_PERCENTAGE">{t('enums.distributionMethod.OWNERSHIP_PERCENTAGE')}</option>
                        <option value="FIXED_PERCENTAGE">{t('enums.distributionMethod.FIXED_PERCENTAGE')}</option>
                        <option value="FIXED_AMOUNT">{t('enums.distributionMethod.FIXED_AMOUNT')}</option>
                        <option value="CUSTOM">{t('enums.distributionMethod.CUSTOM')}</option>
                        <option value="PRIORITY_BASED">{t('enums.distributionMethod.PRIORITY_BASED')}</option>
                        <option value="HYBRID">{t('enums.distributionMethod.HYBRID')}</option>
                      </select>
                    </div>
                    <div>
                      <Label>{t('agreements.distributionPct')}</Label>
                      <Input
                        dir="ltr"
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={form.distPct}
                        onChange={(e) => setForm({ ...form, distPct: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                      {t('app.cancel', { ns: 'common' })}
                    </Button>
                    <Button type="submit">{t('agreements.createAgreement')}</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="space-y-4">
        {(agrQ.data ?? []).length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-10 text-center text-sm text-muted-foreground">
            {t('agreements.empty')}
          </div>
        ) : (
          agrQ.data?.map((a) => (
            <Card key={a.id}>
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                  <span>
                    <span className="font-mono text-sm" dir="ltr">
                      {a.agreementNumber}
                    </span>{' '}
                    · {pickLocalized(a.titleEn, a.titleAr, locale)}
                    <Badge variant="outline" className="ms-2 text-[10px]">
                      {t(`enums.agreementType.${a.agreementType}`, { defaultValue: a.agreementType })}
                    </Badge>
                    <Badge variant="outline" className="ms-1 text-[10px]" dir="ltr">
                      v{formatInteger(a.currentVersionNo, locale)}
                    </Badge>
                  </span>
                  <StatusBadge status={a.status} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <p className="text-muted-foreground">
                  {t('agreements.periodMeta')}{' '}
                  <strong className="font-mono">
                    {formatDate(a.startDate, locale)} <span className="inline-block rtl:rotate-180">→</span>{' '}
                    {formatDate(a.endDate, locale)}
                  </strong>{' '}
                  · {t('agreements.partiesMeta')}{' '}
                  {a.parties.map((p) => p.partyName).join(', ') || '—'}
                </p>
                <div className="space-y-2">
                  {a.versions.map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-subtle/30 p-3">
                      <div>
                        <p className="font-semibold">
                          {t('agreements.versionLabel', {
                            version: formatInteger(v.versionNo, locale),
                            summary: v.changeSummary ?? t('agreements.snapshotFallback'),
                          })}
                        </p>
                        <p className="text-muted-foreground">
                          {t('agreements.rulesMeta')}{' '}
                          {v.distributionRules
                            .map((r) => {
                              const ownerLabel = pickLocalized(r.owner.nameEn, r.owner.nameAr, locale)
                              const methodLabel = t(`enums.distributionMethod.${r.method}`, { defaultValue: r.method })
                              return `${ownerLabel} (${methodLabel}${r.fixedPercentage != null ? ` ${formatPercent(r.fixedPercentage, locale, 2)}` : ''})`
                            })
                            .join(' · ') || t('agreements.defaultLegalShare')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={v.status} />
                        {v.status !== 'APPROVED' && hasClientPermission(adminUser, 'owners.agreement.approve') && (
                          <Button
                            size="sm"
                            onClick={async () => {
                              try {
                                await approveAgreementVersionFn({ data: { versionId: v.id } })
                                await qc.invalidateQueries({ queryKey: ['owners'] })
                                toast.success(
                                  t('agreements.toasts.versionApproved', {
                                    version: formatInteger(v.versionNo, locale),
                                  }),
                                )
                              } catch (err) {
                                toast.error(translateError(err, t))
                              }
                            }}
                          >
                            <CheckCircle2 className="me-1 h-3.5 w-3.5" /> {t('agreements.approve')}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {hasClientPermission(adminUser, 'owners.agreement.update') && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        const summary = window.prompt(t('agreements.versionPrompt'))
                        if (!summary) return
                        try {
                          await createAgreementVersionFn({
                            data: {
                              agreementId: a.id,
                              effectiveFrom: new Date().toISOString().slice(0, 10),
                              changeSummary: summary,
                            },
                          })
                          await qc.invalidateQueries({ queryKey: ['owners'] })
                          toast.success(t('agreements.toasts.versionCreated'))
                        } catch (err) {
                          toast.error(translateError(err, t))
                        }
                      }}
                    >
                      {t('agreements.createNewVersion')}
                    </Button>
                  )}
                  {a.status === 'ACTIVE' && hasClientPermission(adminUser, 'owners.agreement.terminate') && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        const reason = window.prompt(t('agreements.terminatePrompt'))
                        if (!reason) return
                        try {
                          await terminateOwnerAgreementFn({ data: { id: a.id, reason } })
                          await qc.invalidateQueries({ queryKey: ['owners'] })
                          toast.success(t('agreements.toasts.terminated'))
                        } catch (err) {
                          toast.error(translateError(err, t))
                        }
                      }}
                    >
                      {t('agreements.terminate')}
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
