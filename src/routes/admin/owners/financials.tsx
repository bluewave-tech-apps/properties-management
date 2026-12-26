import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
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
import { queryKeys } from '@/core/query/query-keys'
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
  const qc = useQueryClient()
  const finQ = useQuery({ queryKey: queryKeys.ownerFinancials(adminUser.activeCompanyId), queryFn: () => getOwnerFinancialOverviewFn() })
  const stmtQ = useQuery({ queryKey: queryKeys.ownerStatements(adminUser.activeCompanyId), queryFn: () => listOwnerStatementsFn() })
  const ownersQ = useQuery({ queryKey: queryKeys.ownersList(adminUser.activeCompanyId, { page: 1, pageSize: 100 }), queryFn: () => listOwnersDirectoryFn({ data: { page: 1, pageSize: 100 } }) })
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
      toast.success(`Statement exported as ${format.toUpperCase()}.`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owner Financials, Ledger & Statements"
        subtitle="Immutable owner financial sub-ledger distinguishing Accrued vs Collected cash, Payable, Paid, Retained, and Disputed balances."
      />

      {s && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Accrued (Pending Collection)', val: s.accrued, cls: 'text-amber-800' },
            { label: 'Collected (Cash In)', val: s.collected, cls: 'text-emerald-700' },
            { label: 'Payable Balance', val: s.payable, cls: 'text-emerald-900' },
            { label: 'Paid Out', val: s.paid, cls: 'text-sky-800' },
            { label: 'Management Fees', val: s.fees, cls: 'text-emerald-950' },
            { label: 'Expenses', val: s.expenses, cls: 'text-emerald-950' },
            { label: 'Retentions Held', val: s.retained, cls: 'text-indigo-800' },
            { label: 'Disputed Amount', val: s.disputed, cls: 'text-red-700' },
          ].map((k) => (
            <Card key={k.label}>
              <CardContent className="p-4">
                <p className="text-xs text-emerald-900/60">{k.label}</p>
                <p className={`mt-1 font-mono text-xl font-bold ${k.cls}`}>{k.val}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Tabs defaultValue="ledger">
        <TabsList>
          <TabsTrigger value="ledger">Immutable Owner Ledger</TabsTrigger>
          <TabsTrigger value="statements">Owner Statements ({stmtQ.data?.length ?? 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="ledger" className="space-y-4">
          {hasClientPermission(adminUser, 'owners.entitlement.calculate') && (
            <Card>
              <CardHeader><CardTitle className="text-sm">Post Ledger Entry (Idempotent & Immutable)</CardTitle></CardHeader>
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
                      toast.success('Ledger entry posted immutably.')
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Posting failed')
                    }
                  }}
                >
                  <select required className="h-10 rounded-md border px-2 text-xs" value={ledgerForm.ownerId} onChange={(e) => setLedgerForm({ ...ledgerForm, ownerId: e.target.value })}>
                    <option value="">Select owner...</option>
                    {owners.map((o) => <option key={o.id} value={o.id}>{o.nameEn}</option>)}
                  </select>
                  <select className="h-10 rounded-md border px-2 text-xs" value={ledgerForm.entryType} onChange={(e) => setLedgerForm({ ...ledgerForm, entryType: e.target.value as typeof ledgerForm.entryType })}>
                    <option value="RENTAL_INCOME">Rental Income</option>
                    <option value="OTHER_INCOME">Other Income</option>
                    <option value="MANAGEMENT_FEE">Management Fee</option>
                    <option value="MAINTENANCE_EXPENSE">Maintenance Expense</option>
                    <option value="UTILITIES">Utilities</option>
                    <option value="INSURANCE">Insurance</option>
                    <option value="TAXES">Taxes</option>
                    <option value="RETENTION">Retention</option>
                    <option value="ADJUSTMENT">Adjustment</option>
                  </select>
                  <select className="h-10 rounded-md border px-2 text-xs" value={ledgerForm.basis} onChange={(e) => setLedgerForm({ ...ledgerForm, basis: e.target.value as 'ACCRUED' | 'COLLECTED' })}>
                    <option value="COLLECTED">Collected (Cash)</option>
                    <option value="ACCRUED">Accrued</option>
                  </select>
                  <select className="h-10 rounded-md border px-2 text-xs" value={ledgerForm.direction} onChange={(e) => setLedgerForm({ ...ledgerForm, direction: e.target.value as 'CREDIT' | 'DEBIT' })}>
                    <option value="CREDIT">Credit (+)</option>
                    <option value="DEBIT">Debit (-)</option>
                  </select>
                  <Input type="number" step="0.01" min="0.01" required placeholder="Amount" value={ledgerForm.amount} onChange={(e) => setLedgerForm({ ...ledgerForm, amount: Number(e.target.value) })} />
                  <select className="h-10 rounded-md border px-2 text-xs" value={ledgerForm.currencyId || currencies[0]?.id || ''} onChange={(e) => setLedgerForm({ ...ledgerForm, currencyId: e.target.value })}>
                    {currencies.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
                  </select>
                  <Input type="date" required value={ledgerForm.entryDate} onChange={(e) => setLedgerForm({ ...ledgerForm, entryDate: e.target.value })} />
                  <div className="flex gap-2">
                    <Input required placeholder="Description" value={ledgerForm.description} onChange={(e) => setLedgerForm({ ...ledgerForm, description: e.target.value })} />
                    <Button type="submit" size="sm"><Plus className="h-4 w-4" /></Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Entry #</TableHead><TableHead>Date</TableHead><TableHead>Owner</TableHead><TableHead>Category</TableHead><TableHead>Basis</TableHead><TableHead>Debit</TableHead><TableHead>Credit</TableHead><TableHead>Description</TableHead></TableRow></TableHeader>
              <TableBody>
                {(finQ.data?.ledger ?? []).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-mono text-xs">{e.entryNo}</TableCell>
                    <TableCell className="font-mono text-xs">{e.entryDate}</TableCell>
                    <TableCell className="text-xs font-medium">{e.owner.nameEn}</TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px]">{e.entryType}</Badge></TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px]">{e.basis}</Badge></TableCell>
                    <TableCell className="font-mono text-xs text-red-700">{e.debitAmount !== '0.00' ? e.debitAmount : '—'}</TableCell>
                    <TableCell className="font-mono text-xs text-emerald-700">{e.creditAmount !== '0.00' ? e.creditAmount : '—'}</TableCell>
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
              <CardHeader><CardTitle className="text-sm">Generate Statement from Ledger</CardTitle></CardHeader>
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
                      toast.success('Statement generated from ledger.')
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Failed to generate statement')
                    }
                  }}
                >
                  <select required className="h-10 rounded-md border px-2 text-xs" value={stmtForm.ownerId} onChange={(e) => setStmtForm({ ...stmtForm, ownerId: e.target.value })}>
                    <option value="">Select owner...</option>
                    {owners.map((o) => <option key={o.id} value={o.id}>{o.nameEn}</option>)}
                  </select>
                  <select className="h-10 rounded-md border px-2 text-xs" value={stmtForm.currencyId || currencies[0]?.id || ''} onChange={(e) => setStmtForm({ ...stmtForm, currencyId: e.target.value })}>
                    {currencies.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
                  </select>
                  <div><Label className="sr-only">Start</Label><Input type="date" required value={stmtForm.periodStart} onChange={(e) => setStmtForm({ ...stmtForm, periodStart: e.target.value })} /></div>
                  <div><Label className="sr-only">End</Label><Input type="date" required value={stmtForm.periodEnd} onChange={(e) => setStmtForm({ ...stmtForm, periodEnd: e.target.value })} /></div>
                  <Button type="submit" size="sm">Generate Statement</Button>
                </form>
              </CardContent>
            </Card>
          )}

          <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Statement #</TableHead><TableHead>Owner</TableHead><TableHead>Period</TableHead><TableHead>Collected</TableHead><TableHead>Closing</TableHead><TableHead>Status</TableHead><TableHead>Export / Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {(stmtQ.data ?? []).map((st) => (
                  <TableRow key={st.id}>
                    <TableCell className="font-mono text-xs">{st.statementNumber}</TableCell>
                    <TableCell className="text-xs font-medium">{st.owner.nameEn}</TableCell>
                    <TableCell className="font-mono text-xs">{st.periodStart} → {st.periodEnd}</TableCell>
                    <TableCell className="font-mono text-xs text-emerald-700">{st.collectedTotal} {st.currency.code}</TableCell>
                    <TableCell className="font-mono text-xs font-bold">{st.closingBalance} {st.currency.code}</TableCell>
                    <TableCell><StatusBadge status={st.status} /></TableCell>
                    <TableCell className="flex flex-wrap gap-1.5">
                      {hasClientPermission(adminUser, 'owners.statement.export') && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => handleExport(st.id, 'pdf')} className="gap-1 text-xs">
                            <Download className="h-3.5 w-3.5" /> PDF
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleExport(st.id, 'xlsx')} className="gap-1 text-xs">
                            <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                          </Button>
                        </>
                      )}
                      {st.status === 'DRAFT' && hasClientPermission(adminUser, 'owners.statement.approve') && (
                        <Button size="sm" onClick={async () => { await finalizeOwnerStatementFn({ data: { id: st.id, action: 'FINALIZED' } }); await qc.invalidateQueries({ queryKey: ['owners'] }); toast.success('Statement finalized & locked.') }}>
                          Finalize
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
