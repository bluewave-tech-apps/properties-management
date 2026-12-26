import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Download, FileSpreadsheet, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/ui/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import {
  formatCurrency,
  formatDate,
  formatInteger,
  formatNumber,
  getSiteName,
  pickLocalized,
  translateError,
} from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
import { getLookupsFn } from '@/modules/organization/interface/server-fns'
import { listOwnersDirectoryFn } from '@/modules/owners/interface/owners-fns'
import {
  exportOwnerStatementFn,
  finalizeOwnerStatementFn,
  generateOwnerStatementFn,
  getOwnerFinancialOverviewFn,
  listOwnerStatementsFn,
  postOwnerLedgerEntryFn,
} from '@/modules/owners/interface/financials-docs-fns'
import { downloadBase64File } from '@/modules/owners/presentation/owner-download'

export const Route = createFileRoute('/admin/owners/financials')({
  component: OwnerFinancialsPage,
})

function OwnerFinancialsPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['owners', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const siteName = getSiteName(locale, t('app.name', { ns: 'common' }))
  useLocalizedDocumentTitle(`${t('financials.title')} | ${siteName}`)

  const qc = useQueryClient()
  const finQ = useQuery({
    queryKey: queryKeys.ownerFinancials(adminUser.activeCompanyId),
    queryFn: () => getOwnerFinancialOverviewFn(),
  })
  const stmtQ = useQuery({
    queryKey: queryKeys.ownerStatements(adminUser.activeCompanyId),
    queryFn: () => listOwnerStatementsFn(),
  })
  const ownersQ = useQuery({
    queryKey: queryKeys.ownersList(adminUser.activeCompanyId, { page: 1, pageSize: 100 }),
    queryFn: () => listOwnersDirectoryFn({ data: { page: 1, pageSize: 100 } }),
  })
  const lookupsQ = useQuery({ queryKey: queryKeys.lookups, queryFn: () => getLookupsFn() })

  const currencies = lookupsQ.data?.currencies ?? []
  const owners = ownersQ.data?.items ?? []

  const [ledgerForm, setLedgerForm] = useState({
    ownerId: '',
    entryType: 'RENTAL_INCOME' as 'RENTAL_INCOME' | 'OTHER_INCOME' | 'MANAGEMENT_FEE' | 'MAINTENANCE_EXPENSE' | 'UTILITIES' | 'INSURANCE' | 'TAXES' | 'RETENTION' | 'ADJUSTMENT',
    basis: 'COLLECTED' as 'ACCRUED' | 'COLLECTED',
    direction: 'CREDIT' as 'CREDIT' | 'DEBIT',
    amount: 1000,
    currencyId: '',
    entryDate: new Date().toISOString().slice(0, 10),
    description: '',
  })
  const [stmtForm, setStmtForm] = useState({
    ownerId: '',
    currencyId: '',
    periodStart: `${new Date().toISOString().slice(0, 7)}-01`,
    periodEnd: new Date().toISOString().slice(0, 10),
  })

  const s = finQ.data?.summary
  const handleExport = async (id: string, format: 'pdf' | 'xlsx') => {
    try {
      const file = await exportOwnerStatementFn({ data: { id, format } })
      downloadBase64File(file)
      toast.success(t('financials.toasts.exported', { format: format.toUpperCase() }))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('financials.title')} subtitle={t('financials.subtitle')} />

      {s && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: t('financials.kpi.accrued'), val: s.accrued, cls: 'text-amber-800' },
            { label: t('financials.kpi.collected'), val: s.collected, cls: 'text-cobalt' },
            { label: t('financials.kpi.payable'), val: s.payable, cls: 'text-foreground' },
            { label: t('financials.kpi.paid'), val: s.paid, cls: 'text-sky-800' },
            { label: t('financials.kpi.fees'), val: s.fees, cls: 'text-foreground' },
            { label: t('financials.kpi.expenses'), val: s.expenses, cls: 'text-foreground' },
            { label: t('financials.kpi.retained'), val: s.retained, cls: 'text-indigo-800' },
            { label: t('financials.kpi.disputed'), val: s.disputed, cls: 'text-red-700' },
          ].map((k) => (
            <Card key={k.label}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className={`mt-1 font-mono text-xl font-bold ${k.cls}`} dir="ltr">
                  {formatNumber(k.val, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Tabs defaultValue="ledger">
        <TabsList>
          <TabsTrigger value="ledger">{t('financials.tabs.ledger')}</TabsTrigger>
          <TabsTrigger value="statements">
            {t('financials.tabs.statements', { count: formatInteger(stmtQ.data?.length ?? 0, locale) })}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="ledger" className="space-y-4">
          {hasClientPermission(adminUser, 'owners.entitlement.calculate') && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">{t('financials.postEntryTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  className="grid gap-3 sm:grid-cols-4"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    try {
                      await postOwnerLedgerEntryFn({
                        data: {
                          ...ledgerForm,
                          currencyId: ledgerForm.currencyId || currencies[0]?.id,
                          amount: Number(ledgerForm.amount),
                          idempotencyKey: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        },
                      })
                      await qc.invalidateQueries({ queryKey: ['owners'] })
                      setLedgerForm({ ...ledgerForm, description: '' })
                      toast.success(t('financials.toasts.entryPosted'))
                    } catch (err) {
                      toast.error(translateError(err, t))
                    }
                  }}
                >
                  <select
                    required
                    className="h-10 rounded-md border px-2 text-xs"
                    value={ledgerForm.ownerId}
                    onChange={(e) => setLedgerForm({ ...ledgerForm, ownerId: e.target.value })}
                  >
                    <option value="">{t('financials.selectOwner')}</option>
                    {owners.map((o) => (
                      <option key={o.id} value={o.id}>
                        {pickLocalized(o.nameEn, o.nameAr, locale)}
                      </option>
                    ))}
                  </select>
                  <select
                    className="h-10 rounded-md border px-2 text-xs"
                    value={ledgerForm.entryType}
                    onChange={(e) => setLedgerForm({ ...ledgerForm, entryType: e.target.value as typeof ledgerForm.entryType })}
                  >
                    <option value="RENTAL_INCOME">{t('enums.ledgerEntryType.RENTAL_INCOME')}</option>
                    <option value="OTHER_INCOME">{t('enums.ledgerEntryType.OTHER_INCOME')}</option>
                    <option value="MANAGEMENT_FEE">{t('enums.ledgerEntryType.MANAGEMENT_FEE')}</option>
                    <option value="MAINTENANCE_EXPENSE">{t('enums.ledgerEntryType.MAINTENANCE_EXPENSE')}</option>
                    <option value="UTILITIES">{t('enums.ledgerEntryType.UTILITIES')}</option>
                    <option value="INSURANCE">{t('enums.ledgerEntryType.INSURANCE')}</option>
                    <option value="TAXES">{t('enums.ledgerEntryType.TAXES')}</option>
                    <option value="RETENTION">{t('enums.ledgerEntryType.RETENTION')}</option>
                    <option value="ADJUSTMENT">{t('enums.ledgerEntryType.ADJUSTMENT')}</option>
                  </select>
                  <select
                    className="h-10 rounded-md border px-2 text-xs"
                    value={ledgerForm.basis}
                    onChange={(e) => setLedgerForm({ ...ledgerForm, basis: e.target.value as 'ACCRUED' | 'COLLECTED' })}
                  >
                    <option value="COLLECTED">{t('enums.ledgerBasis.COLLECTED')}</option>
                    <option value="ACCRUED">{t('enums.ledgerBasis.ACCRUED')}</option>
                  </select>
                  <select
                    className="h-10 rounded-md border px-2 text-xs"
                    value={ledgerForm.direction}
                    onChange={(e) => setLedgerForm({ ...ledgerForm, direction: e.target.value as 'CREDIT' | 'DEBIT' })}
                  >
                    <option value="CREDIT">{t('enums.ledgerDirection.CREDIT')}</option>
                    <option value="DEBIT">{t('enums.ledgerDirection.DEBIT')}</option>
                  </select>
                  <Input
                    dir="ltr"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder={t('financials.amountPlaceholder')}
                    value={ledgerForm.amount}
                    onChange={(e) => setLedgerForm({ ...ledgerForm, amount: Number(e.target.value) })}
                  />
                  <select
                    className="h-10 rounded-md border px-2 text-xs"
                    value={ledgerForm.currencyId || currencies[0]?.id || ''}
                    onChange={(e) => setLedgerForm({ ...ledgerForm, currencyId: e.target.value })}
                  >
                    {currencies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                  <Input
                    dir="ltr"
                    type="date"
                    required
                    value={ledgerForm.entryDate}
                    onChange={(e) => setLedgerForm({ ...ledgerForm, entryDate: e.target.value })}
                  />
                  <div className="flex gap-2">
                    <Input
                      required
                      placeholder={t('financials.descriptionPlaceholder')}
                      value={ledgerForm.description}
                      onChange={(e) => setLedgerForm({ ...ledgerForm, description: e.target.value })}
                    />
                    <Button type="submit" size="sm">
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('financials.columns.entryNo')}</TableHead>
                  <TableHead>{t('app.date', { ns: 'common' })}</TableHead>
                  <TableHead>{t('financials.columns.owner')}</TableHead>
                  <TableHead>{t('financials.columns.category')}</TableHead>
                  <TableHead>{t('financials.columns.basis')}</TableHead>
                  <TableHead>{t('financials.columns.debit')}</TableHead>
                  <TableHead>{t('financials.columns.credit')}</TableHead>
                  <TableHead>{t('app.description', { ns: 'common' })}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(finQ.data?.ledger ?? []).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-mono text-xs" dir="ltr">
                      {e.entryNo}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{formatDate(e.entryDate, locale)}</TableCell>
                    <TableCell className="text-xs font-medium">
                      {pickLocalized(e.owner.nameEn, e.owner.nameAr, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px]">
                        {t(`enums.ledgerEntryType.${e.entryType}`, { defaultValue: e.entryType })}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px]">
                        {t(`enums.ledgerBasis.${e.basis}`, { defaultValue: e.basis })}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-red-700" dir="ltr">
                      {Number(e.debitAmount) !== 0
                        ? formatNumber(e.debitAmount, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                        : '—'}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-cobalt" dir="ltr">
                      {Number(e.creditAmount) !== 0
                        ? formatNumber(e.creditAmount, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                        : '—'}
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-xs">{e.description}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="statements" className="space-y-4">
          {hasClientPermission(adminUser, 'owners.statement.generate') && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">{t('financials.generateTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  className="grid gap-3 sm:grid-cols-5"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    try {
                      await generateOwnerStatementFn({
                        data: { ...stmtForm, currencyId: stmtForm.currencyId || currencies[0]?.id },
                      })
                      await qc.invalidateQueries({ queryKey: ['owners'] })
                      toast.success(t('financials.toasts.statementGenerated'))
                    } catch (err) {
                      toast.error(translateError(err, t))
                    }
                  }}
                >
                  <select
                    required
                    className="h-10 rounded-md border px-2 text-xs"
                    value={stmtForm.ownerId}
                    onChange={(e) => setStmtForm({ ...stmtForm, ownerId: e.target.value })}
                  >
                    <option value="">{t('financials.selectOwner')}</option>
                    {owners.map((o) => (
                      <option key={o.id} value={o.id}>
                        {pickLocalized(o.nameEn, o.nameAr, locale)}
                      </option>
                    ))}
                  </select>
                  <select
                    className="h-10 rounded-md border px-2 text-xs"
                    value={stmtForm.currencyId || currencies[0]?.id || ''}
                    onChange={(e) => setStmtForm({ ...stmtForm, currencyId: e.target.value })}
                  >
                    {currencies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                  <div>
                    <Label className="sr-only">{t('financials.startDate')}</Label>
                    <Input
                      dir="ltr"
                      type="date"
                      required
                      value={stmtForm.periodStart}
                      onChange={(e) => setStmtForm({ ...stmtForm, periodStart: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="sr-only">{t('financials.endDate')}</Label>
                    <Input
                      dir="ltr"
                      type="date"
                      required
                      value={stmtForm.periodEnd}
                      onChange={(e) => setStmtForm({ ...stmtForm, periodEnd: e.target.value })}
                    />
                  </div>
                  <Button type="submit" size="sm">
                    {t('financials.generateStatement')}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('financials.columns.statementNo')}</TableHead>
                  <TableHead>{t('financials.columns.owner')}</TableHead>
                  <TableHead>{t('financials.columns.period')}</TableHead>
                  <TableHead>{t('financials.columns.collected')}</TableHead>
                  <TableHead>{t('financials.columns.closing')}</TableHead>
                  <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                  <TableHead>{t('financials.columns.exportActions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(stmtQ.data ?? []).map((st) => (
                  <TableRow key={st.id}>
                    <TableCell className="font-mono text-xs" dir="ltr">
                      {st.statementNumber}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {pickLocalized(st.owner.nameEn, st.owner.nameAr, locale)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {formatDate(st.periodStart, locale)} <span className="inline-block rtl:rotate-180">→</span>{' '}
                      {formatDate(st.periodEnd, locale)}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-cobalt" dir="ltr">
                      {formatCurrency(st.collectedTotal, st.currency.code, locale)}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-bold" dir="ltr">
                      {formatCurrency(st.closingBalance, st.currency.code, locale)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={st.status} />
                    </TableCell>
                    <TableCell className="flex flex-wrap gap-1.5">
                      {hasClientPermission(adminUser, 'owners.statement.export') && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => handleExport(st.id, 'pdf')} className="gap-1 text-xs">
                            <Download className="h-3.5 w-3.5" /> {t('financials.pdf')}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleExport(st.id, 'xlsx')} className="gap-1 text-xs">
                            <FileSpreadsheet className="h-3.5 w-3.5" /> {t('financials.excel')}
                          </Button>
                        </>
                      )}
                      {st.status === 'DRAFT' && hasClientPermission(adminUser, 'owners.statement.approve') && (
                        <Button
                          size="sm"
                          onClick={async () => {
                            try {
                              await finalizeOwnerStatementFn({ data: { id: st.id, action: 'FINALIZED' } })
                              await qc.invalidateQueries({ queryKey: ['owners'] })
                              toast.success(t('financials.toasts.statementFinalized'))
                            } catch (err) {
                              toast.error(translateError(err, t))
                            }
                          }}
                        >
                          {t('financials.finalize')}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
