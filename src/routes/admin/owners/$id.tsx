import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, CheckCircle2, Eye, Plus, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/ui/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import {
  formatDate,
  formatDateTime,
  formatInteger,
  formatNumber,
  formatPercent,
  getSiteName,
  pickLocalized,
  translateError,
} from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import {
  addOwnerBankAccountFn,
  addOwnerContactFn,
  addOwnerRepresentativeFn,
  changeOwnerStatusFn,
  getOwnerDetailFn,
  logOwnerCommunicationFn,
  revealOwnerPiiFn,
  verifyOwnerBankAccountFn,
} from '@/modules/owners/interface/owners-fns'
import { getLookupsFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/owners/$id')({
  component: OwnerDetailPage,
})

function OwnerDetailPage() {
  const { id } = Route.useParams()
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['owners', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))

  const qc = useQueryClient()
  const detailQ = useQuery({
    queryKey: queryKeys.ownerDetail(id),
    queryFn: () => getOwnerDetailFn({ data: { id } }),
  })
  const lookupsQ = useQuery({
    queryKey: queryKeys.lookups,
    queryFn: () => getLookupsFn(),
  })

  const ownerTitleName = detailQ.data
    ? pickLocalized(detailQ.data.nameEn, detailQ.data.nameAr, locale)
    : t('title')
  useLocalizedDocumentTitle(`${ownerTitleName} | ${siteName}`)

  const [revealed, setRevealed] = useState<Record<string, string>>({})
  const [contactVal, setContactVal] = useState('')
  const [commSubject, setCommSubject] = useState('')
  const [commBody, setCommBody] = useState('')
  const [bankForm, setBankForm] = useState({ bankName: '', accountHolderName: '', iban: '', currencyId: '' })
  const [repForm, setRepForm] = useState({
    fullNameEn: '',
    poaNumber: '',
    effectiveFrom: new Date().toISOString().slice(0, 10),
  })

  if (detailQ.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-surface-subtle" />
  if (detailQ.isError || !detailQ.data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        {detailQ.error ? translateError(detailQ.error, t) : t('detail.notFound')}
      </div>
    )
  }

  const o = detailQ.data
  const currencies = lookupsQ.data?.currencies ?? []
  const primaryName = pickLocalized(o.nameEn, o.nameAr, locale)
  const secondaryName = locale === 'AR' ? o.nameEn : o.nameAr

  const refresh = () => qc.invalidateQueries({ queryKey: queryKeys.ownerDetail(id) })

  const transition = async (
    targetStatus: 'PENDING_VERIFICATION' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED' | 'ARCHIVED',
  ) => {
    try {
      await changeOwnerStatusFn({ data: { ownerId: o.id, targetStatus } })
      await refresh()
      toast.success(
        t('detail.toasts.statusChanged', {
          status: t(`status.${targetStatus}`, { ns: 'common', defaultValue: targetStatus }),
        }),
      )
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const handleReveal = async (
    field: 'nationalId' | 'passportNo' | 'taxRegistrationNo' | 'commercialRegistrationNo',
  ) => {
    try {
      const res = await revealOwnerPiiFn({
        data: { ownerId: o.id, field, reason: t('detail.revealReason') },
      })
      if (res.value) {
        setRevealed((r) => ({ ...r, [field]: res.value! }))
        toast.success(t('detail.toasts.piiRevealed'))
      }
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-tint-teal-ink">
        <Link to="/admin/owners" className="inline-flex items-center gap-1 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {t('detail.backToOwners')}
        </Link>
      </div>

      <PageHeader
        title={`${primaryName} (${o.code})`}
        subtitle={`${secondaryName} · ${t(`enums.ownerType.${o.ownerType}`, { defaultValue: o.ownerType })} · ${t(`enums.classification.${o.classification}`, { defaultValue: o.classification })}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={o.status} />
            {o.status === 'DRAFT' && (
              <Button size="sm" variant="outline" onClick={() => transition('PENDING_VERIFICATION')}>
                {t('detail.submitForVerification')}
              </Button>
            )}
            {(o.status === 'PENDING_VERIFICATION' || o.status === 'SUSPENDED') &&
              hasClientPermission(adminUser, 'owners.owner.verify') && (
                <Button size="sm" onClick={() => transition('ACTIVE')} className="gap-1">
                  <ShieldCheck className="h-4 w-4" /> {t('detail.verifyAndActivate')}
                </Button>
              )}
            {o.status === 'ACTIVE' && hasClientPermission(adminUser, 'owners.owner.suspend') && (
              <Button size="sm" variant="outline" onClick={() => transition('SUSPENDED')}>
                {t('detail.suspend')}
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t('detail.kpi.accruedIncome')}</p>
            <p className="mt-1 font-mono text-lg font-bold" dir="ltr">
              {formatNumber(o.financialSummary.accruedTotal, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t('detail.kpi.collectedIncome')}</p>
            <p className="mt-1 font-mono text-lg font-bold text-cobalt" dir="ltr">
              {formatNumber(o.financialSummary.collectedTotal, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t('detail.kpi.totalPayouts')}</p>
            <p className="mt-1 font-mono text-lg font-bold" dir="ltr">
              {formatNumber(o.financialSummary.payoutsTotal, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t('detail.kpi.netLedgerBalance')}</p>
            <p className="mt-1 font-mono text-lg font-bold text-foreground" dir="ltr">
              {formatNumber(o.financialSummary.netBalance, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="overview">{t('detail.tabs.overview')}</TabsTrigger>
          <TabsTrigger value="properties">
            {t('detail.tabs.properties', { count: formatInteger(o.ownerships.length, locale) })}
          </TabsTrigger>
          <TabsTrigger value="banks">
            {t('detail.tabs.banks', { count: formatInteger(o.bankAccounts.length, locale) })}
          </TabsTrigger>
          <TabsTrigger value="reps">
            {t('detail.tabs.reps', { count: formatInteger(o.representatives.length, locale) })}
          </TabsTrigger>
          <TabsTrigger value="agreements">
            {t('detail.tabs.agreements', { count: formatInteger(o.agreements.length, locale) })}
          </TabsTrigger>
          <TabsTrigger value="comms">{t('detail.tabs.comms')}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('detail.identifiersTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {[
                { key: 'nationalId' as const, label: t('detail.fields.nationalId'), masked: o.nationalOrRegMasked, hasEnc: o.hasEncryptedNationalId },
                { key: 'passportNo' as const, label: t('detail.fields.passportNo'), masked: o.hasEncryptedPassport ? '********' : null, hasEnc: o.hasEncryptedPassport },
                { key: 'taxRegistrationNo' as const, label: t('detail.fields.taxRegistrationNo'), masked: o.taxRegistrationNoMasked, hasEnc: Boolean(o.taxRegistrationNoMasked) },
                { key: 'commercialRegistrationNo' as const, label: t('detail.fields.commercialRegistrationNo'), masked: o.commercialRegistrationNoMasked, hasEnc: Boolean(o.commercialRegistrationNoMasked) },
              ].map((f) => (
                <div key={f.key} className="flex items-center justify-between rounded-lg border border-border p-2.5">
                  <div>
                    <p className="text-xs text-muted-foreground">{f.label}</p>
                    <p className="font-mono text-sm" dir="ltr">
                      {revealed[f.key] ?? f.masked ?? '—'}
                    </p>
                  </div>
                  {f.hasEnc && hasClientPermission(adminUser, 'owners.owner.pii_view') && !revealed[f.key] && (
                    <Button size="sm" variant="outline" onClick={() => handleReveal(f.key)} className="gap-1 text-xs">
                      <Eye className="h-3.5 w-3.5" /> {t('detail.reveal')}
                    </Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('detail.contactsTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {o.contacts.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-2">
                    <Badge variant="outline">
                      {t(`enums.contactType.${c.contactType}`, { defaultValue: c.contactType })}
                    </Badge>
                    <span dir="ltr">{c.value}</span>
                  </span>
                  {c.isPrimary && <Badge>{t('detail.primary')}</Badge>}
                </div>
              ))}
              {hasClientPermission(adminUser, 'owners.owner.update') && (
                <form
                  className="flex gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    try {
                      await addOwnerContactFn({ data: { ownerId: o.id, contactType: 'MOBILE', value: contactVal } })
                      setContactVal('')
                      await refresh()
                      toast.success(t('detail.toasts.contactAdded'))
                    } catch (err) {
                      toast.error(translateError(err, t))
                    }
                  }}
                >
                  <Input
                    dir="ltr"
                    placeholder={t('detail.contactPlaceholder')}
                    value={contactVal}
                    onChange={(e) => setContactVal(e.target.value)}
                    required
                  />
                  <Button type="submit" size="sm">
                    <Plus className="h-4 w-4" />
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="properties">
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('detail.columns.scope')}</TableHead>
                  <TableHead>{t('detail.columns.target')}</TableHead>
                  <TableHead>{t('detail.columns.rightType')}</TableHead>
                  <TableHead>{t('detail.columns.sharePct')}</TableHead>
                  <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                  <TableHead>{t('detail.columns.effective')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {o.ownerships.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-20 text-center text-sm text-muted-foreground">
                      {t('detail.noProperties')}
                    </TableCell>
                  </TableRow>
                ) : (
                  o.ownerships.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell>
                        <Badge variant="outline">
                          {t(`enums.scopeLevel.${s.scopeLevel}`, { defaultValue: s.scopeLevel })}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-medium">
                        {pickLocalized(s.property.nameEn, s.property.nameAr, locale)}
                        {s.building ? ` / ${pickLocalized(s.building.nameEn, s.building.nameAr, locale)}` : ''}
                        {s.unit ? ` / ${s.unit.unitNumber}` : ''}
                      </TableCell>
                      <TableCell className="text-xs">
                        {t(`enums.rightType.${s.rightType}`, { defaultValue: s.rightType })}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold" dir="ltr">
                        {formatPercent(s.ownershipPercentage, locale, 2)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={s.verificationStatus} />
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {formatDate(s.effectiveFrom, locale)}                         <span className="inline-block rtl:rotate-180">→</span>{' '}
                        {s.effectiveTo ? formatDate(s.effectiveTo, locale) : t('detail.present')}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="banks" className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('detail.columns.bank')}</TableHead>
                  <TableHead>{t('detail.columns.accountHolder')}</TableHead>
                  <TableHead>{t('detail.columns.ibanMasked')}</TableHead>
                  <TableHead>{t('app.currency', { ns: 'common' })}</TableHead>
                  <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                  <TableHead>{t('app.actions', { ns: 'common' })}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {o.bankAccounts.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="text-xs font-medium">{b.bankName}</TableCell>
                    <TableCell className="text-xs">{b.accountHolderName}</TableCell>
                    <TableCell className="font-mono text-xs" dir="ltr">
                      {b.ibanMasked ?? b.accountNoMasked ?? '—'}
                    </TableCell>
                    <TableCell className="text-xs" dir="ltr">
                      {b.currency.code}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={b.verificationStatus} />
                    </TableCell>
                    <TableCell>
                      {b.verificationStatus === 'PENDING' && hasClientPermission(adminUser, 'owners.bank_account.verify') && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await verifyOwnerBankAccountFn({ data: { id: b.id, decision: 'VERIFIED' } })
                              await refresh()
                              toast.success(t('detail.toasts.bankVerified'))
                            } catch (err) {
                              toast.error(translateError(err, t))
                            }
                          }}
                        >
                          <CheckCircle2 className="me-1 h-3.5 w-3.5" /> {t('detail.verify')}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {hasClientPermission(adminUser, 'owners.bank_account.manage') && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">{t('detail.addBankTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  className="grid gap-3 sm:grid-cols-4"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    try {
                      await addOwnerBankAccountFn({
                        data: {
                          ownerId: o.id,
                          bankName: bankForm.bankName,
                          accountHolderName: bankForm.accountHolderName || o.nameEn,
                          iban: bankForm.iban,
                          currencyId: bankForm.currencyId || currencies[0]?.id,
                          isPrimary: true,
                        },
                      })
                      setBankForm({ bankName: '', accountHolderName: '', iban: '', currencyId: '' })
                      await refresh()
                      toast.success(t('detail.toasts.bankAdded'))
                    } catch (err) {
                      toast.error(translateError(err, t))
                    }
                  }}
                >
                  <Input
                    required
                    placeholder={t('detail.bankNamePlaceholder')}
                    value={bankForm.bankName}
                    onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                  />
                  <Input
                    placeholder={t('detail.accountHolderPlaceholder')}
                    value={bankForm.accountHolderName}
                    onChange={(e) => setBankForm({ ...bankForm, accountHolderName: e.target.value })}
                  />
                  <Input
                    dir="ltr"
                    required
                    placeholder={t('detail.ibanPlaceholder')}
                    value={bankForm.iban}
                    onChange={(e) => setBankForm({ ...bankForm, iban: e.target.value })}
                  />
                  <div className="flex gap-2">
                    <select
                      className="h-10 flex-1 rounded-md border px-2 text-xs"
                      value={bankForm.currencyId || currencies[0]?.id || ''}
                      onChange={(e) => setBankForm({ ...bankForm, currencyId: e.target.value })}
                    >
                      {currencies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code}
                        </option>
                      ))}
                    </select>
                    <Button type="submit" size="sm">
                      {t('app.add', { ns: 'common' })}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="reps" className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('app.name', { ns: 'common' })}</TableHead>
                  <TableHead>{t('detail.columns.poaNumber')}</TableHead>
                  <TableHead>{t('detail.columns.authority')}</TableHead>
                  <TableHead>{t('detail.columns.period')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {o.representatives.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs font-medium">
                      {pickLocalized(r.fullNameEn, r.fullNameAr, locale)}
                    </TableCell>
                    <TableCell className="font-mono text-xs" dir="ltr">
                      {r.poaNumber ?? '—'}
                    </TableCell>
                    <TableCell className="text-xs">
                      {[
                        r.canSignAgreements && t('enums.authority.sign'),
                        r.canApproveTransfers && t('enums.authority.transfer'),
                        r.canReceivePayouts && t('enums.authority.payout'),
                      ]
                        .filter(Boolean)
                        .join(', ') || t('enums.authority.general')}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {formatDate(r.effectiveFrom, locale)}                         <span className="inline-block rtl:rotate-180">→</span>{' '}
                      {r.effectiveTo ? formatDate(r.effectiveTo, locale) : t('detail.openEnd')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {hasClientPermission(adminUser, 'owners.representative.manage') && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">{t('detail.addRepTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  className="grid gap-3 sm:grid-cols-4"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    try {
                      await addOwnerRepresentativeFn({
                        data: {
                          ownerId: o.id,
                          fullNameEn: repForm.fullNameEn,
                          poaNumber: repForm.poaNumber,
                          effectiveFrom: repForm.effectiveFrom,
                          canSignAgreements: true,
                        },
                      })
                      setRepForm({
                        fullNameEn: '',
                        poaNumber: '',
                        effectiveFrom: new Date().toISOString().slice(0, 10),
                      })
                      await refresh()
                      toast.success(t('detail.toasts.repAdded'))
                    } catch (err) {
                      toast.error(translateError(err, t))
                    }
                  }}
                >
                  <Input
                    dir="ltr"
                    required
                    placeholder={t('detail.repFullNameEnPlaceholder')}
                    value={repForm.fullNameEn}
                    onChange={(e) => setRepForm({ ...repForm, fullNameEn: e.target.value })}
                  />
                  <Input
                    dir="ltr"
                    placeholder={t('detail.repPoaPlaceholder')}
                    value={repForm.poaNumber}
                    onChange={(e) => setRepForm({ ...repForm, poaNumber: e.target.value })}
                  />
                  <Input
                    dir="ltr"
                    type="date"
                    required
                    value={repForm.effectiveFrom}
                    onChange={(e) => setRepForm({ ...repForm, effectiveFrom: e.target.value })}
                  />
                  <Button type="submit" size="sm">
                    {t('detail.addRep')}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="agreements">
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('detail.columns.agreementNumber')}</TableHead>
                  <TableHead>{t('detail.columns.title')}</TableHead>
                  <TableHead>{t('app.type', { ns: 'common' })}</TableHead>
                  <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                  <TableHead>{t('detail.columns.period')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {o.agreements.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-mono text-xs" dir="ltr">
                      {a.agreementNumber}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {pickLocalized(a.titleEn, a.titleAr, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {t(`enums.agreementType.${a.agreementType}`, { defaultValue: a.agreementType })}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={a.status} />
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {formatDate(a.startDate, locale)}                         <span className="inline-block rtl:rotate-180">→</span> {formatDate(a.endDate, locale)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="comms" className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('detail.commsTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {o.communications.map((c) => (
                <div key={c.id} className="rounded-lg border border-border p-3 text-xs">
                  <div className="flex justify-between">
                    <strong>{c.subject}</strong>
                    <Badge variant="outline">
                      {t(`enums.channel.${c.channel}`, { defaultValue: c.channel })}
                    </Badge>
                  </div>
                  <p className="mt-1 text-foreground/80">{c.body}</p>
                </div>
              ))}
              {hasClientPermission(adminUser, 'owners.owner.update') && (
                <form
                  className="space-y-2 border-t pt-3"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    try {
                      await logOwnerCommunicationFn({
                        data: {
                          ownerId: o.id,
                          channel: 'EMAIL',
                          direction: 'OUTBOUND',
                          subject: commSubject,
                          body: commBody,
                        },
                      })
                      setCommSubject('')
                      setCommBody('')
                      await refresh()
                      toast.success(t('detail.toasts.commLogged'))
                    } catch (err) {
                      toast.error(translateError(err, t))
                    }
                  }}
                >
                  <Label>{t('detail.logNote')}</Label>
                  <Input
                    required
                    placeholder={t('detail.subjectPlaceholder')}
                    value={commSubject}
                    onChange={(e) => setCommSubject(e.target.value)}
                  />
                  <Input
                    required
                    placeholder={t('detail.detailsPlaceholder')}
                    value={commBody}
                    onChange={(e) => setCommBody(e.target.value)}
                  />
                  <Button type="submit" size="sm">
                    {t('detail.log')}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('detail.auditTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {o.recentAudit.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
                  <span className="font-mono font-semibold" dir="ltr">
                    {a.action}
                  </span>
                  <span className="text-muted-foreground">{formatDateTime(a.createdAt, locale)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
