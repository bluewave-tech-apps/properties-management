import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Plus, Vote } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { formatInteger, formatPercent, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { listOwnersDirectoryFn } from '@/modules/owners/interface/owners-fns'
import {
  createJointGroupFn,
  createOwnershipDisputeFn,
  listJointGroupsFn,
  recordOwnerVoteFn,
} from '@/modules/owners/interface/ownership-fns'

export const Route = createFileRoute('/admin/owners/joint-groups')({
  component: JointOwnershipPage,
})

function JointOwnershipPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['owners', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('jointGroups.title')} | ${siteName}`)

  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    nameEn: '',
    nameAr: '',
    propertyId: '',
    approvalPolicy: 'OWNERSHIP_WEIGHTED_MAJORITY' as
      | 'UNANIMOUS'
      | 'MAJORITY_OF_OWNERS'
      | 'OWNERSHIP_WEIGHTED_MAJORITY'
      | 'AUTHORIZED_REPRESENTATIVE'
      | 'CONTRACT_BASED'
      | 'LEGALLY_REQUIRED',
    quorumPercent: 50.01,
    silenceCountsAsApproval: false,
    ownerId1: '',
    pct1: 50,
    ownerId2: '',
    pct2: 50,
  })

  const groupsQ = useQuery({
    queryKey: queryKeys.jointGroups(adminUser.activeCompanyId),
    queryFn: () => listJointGroupsFn(),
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
      const today = new Date().toISOString().slice(0, 10)
      const members = [
        { ownerId: form.ownerId1, ownershipPercentage: Number(form.pct1), isPrimaryContact: true, effectiveFrom: today },
        ...(form.ownerId2
          ? [{ ownerId: form.ownerId2, ownershipPercentage: Number(form.pct2), isPrimaryContact: false, effectiveFrom: today }]
          : []),
      ]
      await createJointGroupFn({
        data: {
          nameEn: form.nameEn,
          nameAr: form.nameAr,
          propertyId: form.propertyId,
          approvalPolicy: form.approvalPolicy,
          quorumPercent: Number(form.quorumPercent),
          silenceCountsAsApproval: form.silenceCountsAsApproval,
          members,
        },
      })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setOpen(false)
      toast.success(t('jointGroups.toasts.created'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('jointGroups.title')}
        subtitle={t('jointGroups.subtitle')}
        actions={
          hasClientPermission(adminUser, 'owners.joint_group.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" /> {t('jointGroups.createGroup')}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>{t('jointGroups.createTitle')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>{t('jointGroups.nameEn')}</Label>
                      <Input
                        dir="ltr"
                        required
                        value={form.nameEn}
                        onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>{t('jointGroups.nameAr')}</Label>
                      <Input
                        dir="rtl"
                        required
                        value={form.nameAr}
                        onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>{t('jointGroups.propertyLabel')}</Label>
                      <select
                        required
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.propertyId}
                        onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                      >
                        <option value="">{t('app.selectOption', { ns: 'common' })}</option>
                        {(propsQ.data?.items ?? []).map((p) => (
                          <option key={p.id} value={p.id}>
                            {pickLocalized(p.nameEn, p.nameAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>{t('jointGroups.approvalPolicy')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.approvalPolicy}
                        onChange={(e) =>
                          setForm({ ...form, approvalPolicy: e.target.value as typeof form.approvalPolicy })
                        }
                      >
                        <option value="UNANIMOUS">{t('enums.approvalPolicy.UNANIMOUS')}</option>
                        <option value="MAJORITY_OF_OWNERS">{t('enums.approvalPolicy.MAJORITY_OF_OWNERS')}</option>
                        <option value="OWNERSHIP_WEIGHTED_MAJORITY">{t('enums.approvalPolicy.OWNERSHIP_WEIGHTED_MAJORITY')}</option>
                        <option value="AUTHORIZED_REPRESENTATIVE">{t('enums.approvalPolicy.AUTHORIZED_REPRESENTATIVE')}</option>
                        <option value="CONTRACT_BASED">{t('enums.approvalPolicy.CONTRACT_BASED')}</option>
                        <option value="LEGALLY_REQUIRED">{t('enums.approvalPolicy.LEGALLY_REQUIRED')}</option>
                      </select>
                    </div>
                    <div>
                      <Label>{t('jointGroups.primaryMember')}</Label>
                      <select
                        required
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.ownerId1}
                        onChange={(e) => setForm({ ...form, ownerId1: e.target.value })}
                      >
                        <option value="">{t('jointGroups.selectOwner')}</option>
                        {(ownersQ.data?.items ?? []).map((o) => (
                          <option key={o.id} value={o.id}>
                            {pickLocalized(o.nameEn, o.nameAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>{t('jointGroups.sharePct')}</Label>
                      <Input
                        dir="ltr"
                        type="number"
                        step="0.01"
                        min="0.01"
                        max="100"
                        value={form.pct1}
                        onChange={(e) => setForm({ ...form, pct1: Number(e.target.value) })}
                      />
                    </div>
                    <div>
                      <Label>{t('jointGroups.secondMember')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-2 text-sm"
                        value={form.ownerId2}
                        onChange={(e) => setForm({ ...form, ownerId2: e.target.value })}
                      >
                        <option value="">{t('app.optional', { ns: 'common' })}</option>
                        {(ownersQ.data?.items ?? []).map((o) => (
                          <option key={o.id} value={o.id}>
                            {pickLocalized(o.nameEn, o.nameAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label>{t('jointGroups.sharePct')}</Label>
                      <Input
                        dir="ltr"
                        type="number"
                        step="0.01"
                        min="0.01"
                        max="100"
                        value={form.pct2}
                        onChange={(e) => setForm({ ...form, pct2: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                      {t('app.cancel', { ns: 'common' })}
                    </Button>
                    <Button type="submit">{t('jointGroups.createGroup')}</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="space-y-4">
        {(groupsQ.data ?? []).length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-10 text-center text-sm text-muted-foreground">
            {t('jointGroups.empty')}
          </div>
        ) : (
          groupsQ.data?.map((g) => (
            <Card key={g.id}>
              <CardHeader className="pb-3">
                <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                  <span>
                    {pickLocalized(g.nameEn, g.nameAr, locale)}{' '}
                    <span className="font-mono text-xs text-muted-foreground" dir="ltr">
                      ({g.code})
                    </span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline">
                      {t(`enums.approvalPolicy.${g.approvalPolicy}`, { defaultValue: g.approvalPolicy })}
                    </Badge>
                    <Badge variant="outline">
                      {t('jointGroups.quorum', { percent: formatPercent(g.quorumPercent, locale, 2) })}
                    </Badge>
                    {!g.silenceCountsAsApproval && (
                      <Badge className="bg-cobalt-soft text-foreground">{t('jointGroups.silenceNotApproval')}</Badge>
                    )}
                    {g.voteOutcome && (
                      <Badge>{t(`enums.voteOutcome.${g.voteOutcome.outcome}`, { defaultValue: g.voteOutcome.outcome })}</Badge>
                    )}
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  {t('jointGroups.propertyMeta')}{' '}
                  <strong>{pickLocalized(g.property.nameEn, g.property.nameAr, locale)}</strong> ·{' '}
                  {t('jointGroups.primaryContactMeta')}{' '}
                  <strong>
                    {g.primaryOwner ? pickLocalized(g.primaryOwner.nameEn, g.primaryOwner.nameAr, locale) : '—'}
                  </strong>{' '}
                  {t('jointGroups.primaryContactNote')}
                </p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {g.members.map((m) => {
                    const memberName = pickLocalized(m.owner.nameEn, m.owner.nameAr, locale)
                    return (
                      <div key={m.id} className="flex items-center justify-between rounded-lg border border-border p-3 text-xs">
                        <div>
                          <p className="font-semibold">{memberName}</p>
                          <p className="font-mono text-muted-foreground">
                            {t('jointGroups.memberShare', {
                              percent: formatPercent(m.ownershipPercentage, locale, 2),
                            })}
                          </p>
                        </div>
                        {hasClientPermission(adminUser, 'owners.joint_group.approve') && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              try {
                                await recordOwnerVoteFn({
                                  data: { groupId: g.id, entityId: g.id, ownerId: m.ownerId, decision: 'APPROVED' },
                                })
                                await qc.invalidateQueries({ queryKey: ['owners'] })
                                toast.success(t('jointGroups.toasts.voteRecorded', { name: memberName }))
                              } catch (err) {
                                toast.error(translateError(err, t))
                              }
                            }}
                          >
                            <Vote className="me-1 h-3.5 w-3.5" /> {t('jointGroups.approve')}
                          </Button>
                        )}
                      </div>
                    )
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    {t('jointGroups.disputesCount', { count: formatInteger(g.disputes.length, locale) })}
                  </span>
                  {hasClientPermission(adminUser, 'owners.joint_group.disputes_manage') && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        const title = window.prompt(t('jointGroups.disputePrompt'))
                        if (!title) return
                        try {
                          await createOwnershipDisputeFn({
                            data: {
                              groupId: g.id,
                              propertyId: g.propertyId,
                              title,
                              description: t('jointGroups.disputeDescription', { code: g.code }),
                            },
                          })
                          await qc.invalidateQueries({ queryKey: ['owners'] })
                          toast.success(t('jointGroups.toasts.disputeLogged'))
                        } catch (err) {
                          toast.error(translateError(err, t))
                        }
                      }}
                    >
                      {t('jointGroups.logDispute')}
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
