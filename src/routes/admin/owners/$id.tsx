import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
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
import { queryKeys } from '@/core/query/query-keys'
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
  const qc = useQueryClient()
  const detailQ = useQuery({
    queryKey: queryKeys.ownerDetail(id),
    queryFn: () => getOwnerDetailFn({ data: { id } }),
  })
  const lookupsQ = useQuery({
    queryKey: queryKeys.lookups,
    queryFn: () => getLookupsFn(),
  })

  const [revealed, setRevealed] = useState<Record<string, string>>({})
  const [contactVal, setContactVal] = useState('')
  const [commSubject, setCommSubject] = useState('')
  const [commBody, setCommBody] = useState('')
  const [bankForm, setBankForm] = useState({ bankName: '', accountHolderName: '', iban: '', currencyId: '' })
  const [repForm, setRepForm] = useState({ fullNameEn: '', poaNumber: '', effectiveFrom: new Date().toISOString().slice(0, 10) })

  if (detailQ.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-emerald-900/10" />
  if (detailQ.isError || !detailQ.data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        {detailQ.error instanceof Error ? detailQ.error.message : 'Owner not found.'}
      </div>
    )
  }

  const o = detailQ.data
  const currencies = lookupsQ.data?.currencies ?? []

  const refresh = () => qc.invalidateQueries({ queryKey: queryKeys.ownerDetail(id) })

  const transition = async (targetStatus: 'PENDING_VERIFICATION' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED' | 'ARCHIVED') => {
    try {
      await changeOwnerStatusFn({ data: { ownerId: o.id, targetStatus } })
      await refresh()
      toast.success(`Owner moved to ${targetStatus}.`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Transition failed')
    }
  }

  const handleReveal = async (field: 'nationalId' | 'passportNo' | 'taxRegistrationNo' | 'commercialRegistrationNo') => {
    try {
      const res = await revealOwnerPiiFn({
        data: { ownerId: o.id, field, reason: 'Authorized compliance review from Owner Profile' },
      })
      if (res.value) {
        setRevealed((r) => ({ ...r, [field]: res.value! }))
        toast.success('Sensitive field revealed & audited.')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Reveal denied')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-emerald-800">
        <Link to="/admin/owners" className="inline-flex items-center gap-1 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Owners
        </Link>
      </div>

      <PageHeader
        title={`${o.nameEn} (${o.code})`}
        subtitle={`${o.nameAr} · ${o.ownerType} · ${o.classification}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={o.status} />
            {o.status === 'DRAFT' && (
              <Button size="sm" variant="outline" onClick={() => transition('PENDING_VERIFICATION')}>
                Submit for Verification
              </Button>
            )}
            {(o.status === 'PENDING_VERIFICATION' || o.status === 'SUSPENDED') &&
              hasClientPermission(adminUser, 'owners.owner.verify') && (
                <Button size="sm" onClick={() => transition('ACTIVE')} className="gap-1">
                  <ShieldCheck className="h-4 w-4" /> Verify & Activate
                </Button>
              )}
            {o.status === 'ACTIVE' && hasClientPermission(adminUser, 'owners.owner.suspend') && (
              <Button size="sm" variant="outline" onClick={() => transition('SUSPENDED')}>
                Suspend
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <Card><CardContent className="p-4"><p className="text-xs text-emerald-900/60">Accrued Income</p><p className="mt-1 font-mono text-lg font-bold">{o.financialSummary.accruedTotal}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-emerald-900/60">Collected Income</p><p className="mt-1 font-mono text-lg font-bold text-emerald-700">{o.financialSummary.collectedTotal}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-emerald-900/60">Total Payouts</p><p className="mt-1 font-mono text-lg font-bold">{o.financialSummary.payoutsTotal}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-emerald-900/60">Net Ledger Balance</p><p className="mt-1 font-mono text-lg font-bold text-emerald-900">{o.financialSummary.netBalance}</p></CardContent></Card>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="overview">Overview & PII</TabsTrigger>
          <TabsTrigger value="properties">Properties ({o.ownerships.length})</TabsTrigger>
          <TabsTrigger value="banks">Bank Accounts ({o.bankAccounts.length})</TabsTrigger>
          <TabsTrigger value="reps">Representatives ({o.representatives.length})</TabsTrigger>
          <TabsTrigger value="agreements">Agreements ({o.agreements.length})</TabsTrigger>
          <TabsTrigger value="comms">Comms & Audit</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-base">Legal & Encrypted Identifiers</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {[
                { key: 'nationalId' as const, label: 'National ID', masked: o.nationalOrRegMasked, hasEnc: o.hasEncryptedNationalId },
                { key: 'passportNo' as const, label: 'Passport No', masked: o.hasEncryptedPassport ? '********' : null, hasEnc: o.hasEncryptedPassport },
                { key: 'taxRegistrationNo' as const, label: 'Tax Registration', masked: o.taxRegistrationNoMasked, hasEnc: Boolean(o.taxRegistrationNoMasked) },
                { key: 'commercialRegistrationNo' as const, label: 'Commercial Reg', masked: o.commercialRegistrationNoMasked, hasEnc: Boolean(o.commercialRegistrationNoMasked) },
              ].map((f) => (
                <div key={f.key} className="flex items-center justify-between rounded-lg border border-emerald-900/10 p-2.5">
                  <div>
                    <p className="text-xs text-emerald-900/60">{f.label}</p>
                    <p className="font-mono text-sm">{revealed[f.key] ?? f.masked ?? '—'}</p>
                  </div>
                  {f.hasEnc && hasClientPermission(adminUser, 'owners.owner.pii_view') && !revealed[f.key] && (
                    <Button size="sm" variant="outline" onClick={() => handleReveal(f.key)} className="gap-1 text-xs">
                      <Eye className="h-3.5 w-3.5" /> Reveal
                    </Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Contacts & Quick Add</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {o.contacts.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-lg border border-emerald-900/10 px-3 py-2 text-xs">
                  <span><Badge variant="outline" className="me-2">{c.contactType}</Badge>{c.value}</span>
                  {c.isPrimary && <Badge>Primary</Badge>}
                </div>
              ))}
              {hasClientPermission(adminUser, 'owners.owner.update') && (
                <form
                  className="flex gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    await addOwnerContactFn({ data: { ownerId: o.id, contactType: 'MOBILE', value: contactVal } })
                    setContactVal('')
                    await refresh()
                    toast.success('Contact added.')
                  }}
                >
                  <Input placeholder="+9665..." value={contactVal} onChange={(e) => setContactVal(e.target.value)} required />
                  <Button type="submit" size="sm"><Plus className="h-4 w-4" /></Button>
                </form>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="properties">
          <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Scope</TableHead><TableHead>Target</TableHead><TableHead>Right Type</TableHead><TableHead>Share %</TableHead><TableHead>Status</TableHead><TableHead>Effective</TableHead></TableRow></TableHeader>
              <TableBody>
                {o.ownerships.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="h-20 text-center text-sm text-emerald-900/55">No properties assigned yet.</TableCell></TableRow>
                ) : o.ownerships.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell><Badge variant="outline">{s.scopeLevel}</Badge></TableCell>
                    <TableCell className="text-xs font-medium">{s.property.nameEn}{s.building ? ` / ${s.building.nameEn}` : ''}{s.unit ? ` / ${s.unit.unitNumber}` : ''}</TableCell>
                    <TableCell className="text-xs">{s.rightType}</TableCell>
                    <TableCell className="font-mono text-xs font-semibold">{s.ownershipPercentage}%</TableCell>
                    <TableCell><StatusBadge status={s.verificationStatus} /></TableCell>
                    <TableCell className="font-mono text-xs">{s.effectiveFrom} → {s.effectiveTo ?? 'Present'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="banks" className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Bank</TableHead><TableHead>Account Holder</TableHead><TableHead>IBAN (Masked)</TableHead><TableHead>Currency</TableHead><TableHead>Status</TableHead><TableHead>Action</TableHead></TableRow></TableHeader>
              <TableBody>
                {o.bankAccounts.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-medium text-xs">{b.bankName}</TableCell>
                    <TableCell className="text-xs">{b.accountHolderName}</TableCell>
                    <TableCell className="font-mono text-xs">{b.ibanMasked ?? b.accountNoMasked ?? '—'}</TableCell>
                    <TableCell className="text-xs">{b.currency.code}</TableCell>
                    <TableCell><StatusBadge status={b.verificationStatus} /></TableCell>
                    <TableCell>
                      {b.verificationStatus === 'PENDING' && hasClientPermission(adminUser, 'owners.bank_account.verify') && (
                        <Button size="sm" variant="outline" onClick={async () => { await verifyOwnerBankAccountFn({ data: { id: b.id, decision: 'VERIFIED' } }); await refresh(); toast.success('Bank verified.') }}>
                          <CheckCircle2 className="me-1 h-3.5 w-3.5" /> Verify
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
              <CardHeader><CardTitle className="text-sm">Add Bank Account</CardTitle></CardHeader>
              <CardContent>
                <form
                  className="grid gap-3 sm:grid-cols-4"
                  onSubmit={async (e) => {
                    e.preventDefault()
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
                    toast.success('Bank account added (encrypted).')
                  }}
                >
                  <Input required placeholder="Bank Name" value={bankForm.bankName} onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })} />
                  <Input placeholder="Account Holder" value={bankForm.accountHolderName} onChange={(e) => setBankForm({ ...bankForm, accountHolderName: e.target.value })} />
                  <Input required placeholder="IBAN (encrypted)" value={bankForm.iban} onChange={(e) => setBankForm({ ...bankForm, iban: e.target.value })} />
                  <div className="flex gap-2">
                    <select className="h-10 flex-1 rounded-md border px-2 text-xs" value={bankForm.currencyId || currencies[0]?.id || ''} onChange={(e) => setBankForm({ ...bankForm, currencyId: e.target.value })}>
                      {currencies.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
                    </select>
                    <Button type="submit" size="sm">Add</Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="reps" className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>POA #</TableHead><TableHead>Authority</TableHead><TableHead>Period</TableHead></TableRow></TableHeader>
              <TableBody>
                {o.representatives.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium text-xs">{r.fullNameEn}</TableCell>
                    <TableCell className="font-mono text-xs">{r.poaNumber ?? '—'}</TableCell>
                    <TableCell className="text-xs">
                      {[r.canSignAgreements && 'Sign', r.canApproveTransfers && 'Transfer', r.canReceivePayouts && 'Payout'].filter(Boolean).join(', ') || 'General'}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{r.effectiveFrom} → {r.effectiveTo ?? 'Open'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {hasClientPermission(adminUser, 'owners.representative.manage') && (
            <Card>
              <CardHeader><CardTitle className="text-sm">Add Authorized Representative</CardTitle></CardHeader>
              <CardContent>
                <form
                  className="grid gap-3 sm:grid-cols-4"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    await addOwnerRepresentativeFn({
                      data: { ownerId: o.id, fullNameEn: repForm.fullNameEn, poaNumber: repForm.poaNumber, effectiveFrom: repForm.effectiveFrom, canSignAgreements: true },
                    })
                    setRepForm({ fullNameEn: '', poaNumber: '', effectiveFrom: new Date().toISOString().slice(0, 10) })
                    await refresh()
                    toast.success('Representative added.')
                  }}
                >
                  <Input required placeholder="Full Name (EN)" value={repForm.fullNameEn} onChange={(e) => setRepForm({ ...repForm, fullNameEn: e.target.value })} />
                  <Input placeholder="POA Number" value={repForm.poaNumber} onChange={(e) => setRepForm({ ...repForm, poaNumber: e.target.value })} />
                  <Input type="date" required value={repForm.effectiveFrom} onChange={(e) => setRepForm({ ...repForm, effectiveFrom: e.target.value })} />
                  <Button type="submit" size="sm">Add Rep</Button>
                </form>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="agreements">
          <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Title</TableHead><TableHead>Type</TableHead><TableHead>Status</TableHead><TableHead>Period</TableHead></TableRow></TableHeader>
              <TableBody>
                {o.agreements.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-mono text-xs">{a.agreementNumber}</TableCell>
                    <TableCell className="text-xs font-medium">{a.titleEn}</TableCell>
                    <TableCell><Badge variant="outline">{a.agreementType}</Badge></TableCell>
                    <TableCell><StatusBadge status={a.status} /></TableCell>
                    <TableCell className="font-mono text-xs">{a.startDate} → {a.endDate}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="comms" className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-base">Communication History</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {o.communications.map((c) => (
                <div key={c.id} className="rounded-lg border border-emerald-900/10 p-3 text-xs">
                  <div className="flex justify-between"><strong>{c.subject}</strong><Badge variant="outline">{c.channel}</Badge></div>
                  <p className="mt-1 text-emerald-900/75">{c.body}</p>
                </div>
              ))}
              {hasClientPermission(adminUser, 'owners.owner.update') && (
                <form
                  className="space-y-2 border-t pt-3"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    await logOwnerCommunicationFn({ data: { ownerId: o.id, channel: 'EMAIL', direction: 'OUTBOUND', subject: commSubject, body: commBody } })
                    setCommSubject(''); setCommBody('')
                    await refresh()
                    toast.success('Communication logged.')
                  }}
                >
                  <Label>Log Note</Label>
                  <Input required placeholder="Subject" value={commSubject} onChange={(e) => setCommSubject(e.target.value)} />
                  <Input required placeholder="Details..." value={commBody} onChange={(e) => setCommBody(e.target.value)} />
                  <Button type="submit" size="sm">Log</Button>
                </form>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Audit Activity</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {o.recentAudit.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-lg border border-emerald-900/10 px-3 py-2 text-xs">
                  <span className="font-mono font-semibold">{a.action}</span>
                  <span className="text-emerald-900/60">{new Date(a.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
