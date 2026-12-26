import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, Plus, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/ui/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { formatDate, formatPercent, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { listOwnersDirectoryFn } from '@/modules/owners/interface/owners-fns'
import {
  createOwnershipShareFn,
  listOwnershipRegistryFn,
  reviewOwnershipShareFn,
} from '@/modules/owners/interface/ownership-fns'
import { OwnershipBar } from '@/modules/owners/presentation/ownership-bar'

export const Route = createFileRoute('/admin/owners/registry')({
  component: OwnershipRegistryPage,
})

function OwnershipRegistryPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['owners', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('registry.title')} | ${siteName}`)

  const qc = useQueryClient()
  const [includeHistory, setIncludeHistory] = useState(false)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    scopeLevel: 'PROPERTY' as 'PROPERTY' | 'BUILDING' | 'UNIT',
    propertyId: '',
    ownerId: '',
    ownershipType: 'FULL' as 'FULL' | 'JOINT' | 'FRACTIONAL' | 'CORPORATE' | 'UNDIVIDED_SHARE',
    rightType: 'LEGAL_OWNERSHIP' as 'LEGAL_OWNERSHIP' | 'USUFRUCT' | 'SURFACE_RIGHT' | 'LONG_LEASEHOLD' | 'OTHER_REAL_RIGHT',
    ownershipPercentage: 100,
    effectiveFrom: new Date().toISOString().slice(0, 10),
  })

  const regQ = useQuery({
    queryKey: queryKeys.ownershipRegistry(adminUser.activeCompanyId, { includeHistory }),
    queryFn: () => listOwnershipRegistryFn({ data: { includeHistory } }),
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
      await createOwnershipShareFn({ data: { ...form, ownershipPercentage: Number(form.ownershipPercentage) } })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setOpen(false)
      toast.success(t('registry.toasts.created'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('registry.title')}
        subtitle={t('registry.subtitle')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-foreground/80">
              <input
                type="checkbox"
                checked={includeHistory}
                onChange={(e) => setIncludeHistory(e.target.checked)}
              />
              {t('registry.showHistorical')}
            </label>
            {hasClientPermission(adminUser, 'owners.share.create') && (
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-1.5">
                    <Plus className="h-4 w-4" /> {t('registry.addShare')}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{t('registry.assignTitle')}</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleCreate} className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label>{t('registry.propertyLabel')}</Label>
                        <select
                          required
                          className="h-10 w-full rounded-md border px-2 text-sm"
                          value={form.propertyId}
                          onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                        >
                          <option value="">{t('registry.selectProperty')}</option>
                          {(propsQ.data?.items ?? []).map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.code} — {pickLocalized(p.nameEn, p.nameAr, locale)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>{t('registry.ownerLabel')}</Label>
                        <select
                          required
                          className="h-10 w-full rounded-md border px-2 text-sm"
                          value={form.ownerId}
                          onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
                        >
                          <option value="">{t('registry.selectOwner')}</option>
                          {(ownersQ.data?.items ?? []).map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.code} — {pickLocalized(o.nameEn, o.nameAr, locale)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>{t('registry.rightType')}</Label>
                        <select
                          className="h-10 w-full rounded-md border px-2 text-sm"
                          value={form.rightType}
                          onChange={(e) => setForm({ ...form, rightType: e.target.value as typeof form.rightType })}
                        >
                          <option value="LEGAL_OWNERSHIP">{t('enums.rightType.LEGAL_OWNERSHIP')}</option>
                          <option value="USUFRUCT">{t('enums.rightType.USUFRUCT')}</option>
                          <option value="SURFACE_RIGHT">{t('enums.rightType.SURFACE_RIGHT')}</option>
                          <option value="LONG_LEASEHOLD">{t('enums.rightType.LONG_LEASEHOLD')}</option>
                          <option value="OTHER_REAL_RIGHT">{t('enums.rightType.OTHER_REAL_RIGHT')}</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>{t('registry.ownershipType')}</Label>
                        <select
                          className="h-10 w-full rounded-md border px-2 text-sm"
                          value={form.ownershipType}
                          onChange={(e) => setForm({ ...form, ownershipType: e.target.value as typeof form.ownershipType })}
                        >
                          <option value="FULL">{t('enums.ownershipType.FULL')}</option>
                          <option value="JOINT">{t('enums.ownershipType.JOINT')}</option>
                          <option value="FRACTIONAL">{t('enums.ownershipType.FRACTIONAL')}</option>
                          <option value="CORPORATE">{t('enums.ownershipType.CORPORATE')}</option>
                          <option value="UNDIVIDED_SHARE">{t('enums.ownershipType.UNDIVIDED_SHARE')}</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>{t('registry.sharePercentage')}</Label>
                        <Input
                          dir="ltr"
                          type="number"
                          step="0.01"
                          min="0.01"
                          max="100"
                          required
                          value={form.ownershipPercentage}
                          onChange={(e) => setForm({ ...form, ownershipPercentage: Number(e.target.value) })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>{t('registry.effectiveFrom')}</Label>
                        <Input
                          dir="ltr"
                          type="date"
                          required
                          value={form.effectiveFrom}
                          onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                        {t('app.cancel', { ns: 'common' })}
                      </Button>
                      <Button type="submit">{t('registry.saveShare')}</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        }
      />

      {(regQ.data ?? []).length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-10 text-center text-sm text-muted-foreground">
          {t('registry.empty')}
        </div>
      ) : (
        <div className="space-y-4">
          {regQ.data?.map((grp) => (
            <Card key={grp.key}>
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                  <span>
                    {pickLocalized(grp.targetLabelEn, grp.targetLabelAr, locale)}
                    <Badge variant="outline" className="ms-2 text-[10px]">
                      {t(`enums.scopeLevel.${grp.scopeLevel}`, { defaultValue: grp.scopeLevel })}
                    </Badge>
                    <Badge variant="outline" className="ms-1 text-[10px]">
                      {t(`enums.rightType.${grp.rightType}`, { defaultValue: grp.rightType })}
                    </Badge>
                  </span>
                  {grp.completeness.isIncomplete && (
                    <Badge className="bg-amber-100 text-amber-900">
                      {t('registry.incompleteBadge', {
                        percent: formatPercent(grp.completeness.totalPercentage, locale, 2),
                      })}
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <OwnershipBar
                  totalPct={grp.completeness.totalPercentage}
                  isCompleteWithRounding={grp.completeness.isCompleteWithRoundingRemainder}
                  segments={grp.shares
                    .filter((s) => s.isActive && s.verificationStatus !== 'REJECTED')
                    .map((s) => ({
                      label: pickLocalized(s.owner.nameEn, s.owner.nameAr, locale),
                      pct: s.ownershipPercentage,
                      verified: s.verificationStatus === 'VERIFIED' || s.verificationStatus === 'APPROVED',
                    }))}
                />
                <div className="overflow-x-auto rounded-lg border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('registry.columns.owner')}</TableHead>
                        <TableHead>{t('app.type', { ns: 'common' })}</TableHead>
                        <TableHead>{t('registry.columns.sharePct')}</TableHead>
                        <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                        <TableHead>{t('registry.columns.effective')}</TableHead>
                        <TableHead>{t('app.actions', { ns: 'common' })}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {grp.shares.map((s) => (
                        <TableRow key={s.id} className={s.isActive ? '' : 'opacity-60'}>
                          <TableCell className="text-xs font-medium">
                            {pickLocalized(s.owner.nameEn, s.owner.nameAr, locale)}{' '}
                            <span dir="ltr">({s.owner.code})</span>
                          </TableCell>
                          <TableCell className="text-xs">
                            {t(`enums.ownershipType.${s.ownershipType}`, { defaultValue: s.ownershipType })}
                          </TableCell>
                          <TableCell className="font-mono text-xs font-semibold" dir="ltr">
                            {formatPercent(s.ownershipPercentage, locale, 2)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={s.verificationStatus} />
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {formatDate(s.effectiveFrom, locale)}                             <span className="inline-block rtl:rotate-180">→</span>{' '}
                            {s.effectiveTo ? formatDate(s.effectiveTo, locale) : t('registry.present')}
                          </TableCell>
                          <TableCell className="flex gap-1.5">
                            {s.isActive && s.verificationStatus === 'PENDING_VERIFICATION' && hasClientPermission(adminUser, 'owners.share.verify') && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={async () => {
                                  try {
                                    await reviewOwnershipShareFn({ data: { id: s.id, decision: 'VERIFIED' } })
                                    await qc.invalidateQueries({ queryKey: ['owners'] })
                                    toast.success(t('registry.toasts.verified'))
                                  } catch (err) {
                                    toast.error(translateError(err, t))
                                  }
                                }}
                              >
                                <CheckCircle2 className="me-1 h-3.5 w-3.5" /> {t('registry.verify')}
                              </Button>
                            )}
                            {s.isActive && s.verificationStatus === 'VERIFIED' && hasClientPermission(adminUser, 'owners.share.approve') && (
                              <Button
                                size="sm"
                                onClick={async () => {
                                  try {
                                    await reviewOwnershipShareFn({ data: { id: s.id, decision: 'APPROVED' } })
                                    await qc.invalidateQueries({ queryKey: ['owners'] })
                                    toast.success(t('registry.toasts.approved'))
                                  } catch (err) {
                                    toast.error(translateError(err, t))
                                  }
                                }}
                              >
                                <ShieldCheck className="me-1 h-3.5 w-3.5" /> {t('registry.approve')}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
