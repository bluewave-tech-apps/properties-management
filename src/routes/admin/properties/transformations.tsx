import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Shuffle, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import {
  executeUnitTransformationFn,
  listUnitTransformationsFn,
  listUnitsFn,
  reviewUnitTransformationFn,
} from '@/modules/properties/interface/pm-structure-fns'

export const Route = createFileRoute('/admin/properties/transformations')({
  component: UnitTransformationsPage,
})

interface DraftResultUnit {
  unitNumber: string
  nameEn: string
  nameAr: string
  totalAreaSqm: string
  netAreaSqm: string
}

function UnitTransformationsPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [type, setType] = useState<'SPLIT' | 'MERGE'>('SPLIT')
  const [propertyId, setPropertyId] = useState('')
  const [sourceIds, setSourceIds] = useState<string[]>([])
  const [reason, setReason] = useState('')
  const [results, setResults] = useState<DraftResultUnit[]>([
    { unitNumber: '', nameEn: '', nameAr: '', totalAreaSqm: '', netAreaSqm: '' },
    { unitNumber: '', nameEn: '', nameAr: '', totalAreaSqm: '', netAreaSqm: '' },
  ])

  const propsQ = useQuery({ queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, { pageSize: 100 }), queryFn: () => listPmPropertiesFn({ data: { pageSize: 100 } }) })
  const unitsQ = useQuery({
    queryKey: queryKeys.pmUnits(adminUser.activeCompanyId, { propertyId }),
    queryFn: () => listUnitsFn({ data: { propertyId, operationalStatus: 'ACTIVE', pageSize: 100 } }),
    enabled: Boolean(propertyId),
  })
  const transQ = useQuery({
    queryKey: queryKeys.pmTransformations(adminUser.activeCompanyId),
    queryFn: () => listUnitTransformationsFn({ data: {} }),
  })

  const availableUnits = unitsQ.data?.items ?? []
  const sourceTotal = sourceIds.reduce(
    (sum, sid) => sum + (availableUnits.find((u) => u.id === sid)?.totalAreaSqm ?? 0),
    0,
  )
  const resultTotal = results.reduce((sum, r) => sum + Number(r.totalAreaSqm || 0), 0)
  const diffSqm = Math.round((resultTotal - sourceTotal) * 100) / 100
  const diffPct = sourceTotal > 0 ? ((Math.abs(diffSqm) / sourceTotal) * 100).toFixed(2) : '0.00'

  const toggleSource = (uid: string) => {
    if (type === 'SPLIT') {
      setSourceIds([uid])
    } else {
      setSourceIds((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await executeUnitTransformationFn({
        data: {
          propertyId,
          transformationType: type,
          idempotencyKey: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
          transformationDate: new Date().toISOString().slice(0, 10),
          reason,
          sourceUnitIds: sourceIds,
          resultingUnits: results.map((r) => ({
            unitNumber: r.unitNumber,
            nameEn: r.nameEn,
            nameAr: r.nameAr,
            unitType: 'APARTMENT',
            totalAreaSqm: Number(r.totalAreaSqm),
            netAreaSqm: Number(r.netAreaSqm),
          })),
        },
      })
      await queryClient.invalidateQueries({ queryKey: ['pm'] })
      setSourceIds([])
      setReason('')
      toast.success(`Transformation recorded (${res.status}).`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Transformation failed')
    }
  }

  const canCreate =
    hasClientPermission(adminUser, 'properties.unit.split') ||
    hasClientPermission(adminUser, 'properties.unit.merge')

  return (
    <div className="space-y-6">
      <PageHeader
        title="Unit Splitting & Merging"
        subtitle="Transactional, idempotent unit transformations preserving full historical lineage and checking contractual obligations."
      />

      {canCreate && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Shuffle className="h-4 w-4 text-emerald-700" />Guided Transformation Wizard</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label>1. Operation</Label>
                  <select className="h-10 w-full rounded-md border px-3 text-sm" value={type} onChange={(e) => {
                    const next = e.target.value as 'SPLIT' | 'MERGE'
                    setType(next)
                    setSourceIds([])
                    setResults(next === 'SPLIT'
                      ? [{ unitNumber: '', nameEn: '', nameAr: '', totalAreaSqm: '', netAreaSqm: '' }, { unitNumber: '', nameEn: '', nameAr: '', totalAreaSqm: '', netAreaSqm: '' }]
                      : [{ unitNumber: '', nameEn: '', nameAr: '', totalAreaSqm: '', netAreaSqm: '' }])
                  }}>
                    <option value="SPLIT">Split (1 → many)</option>
                    <option value="MERGE">Merge (many → 1)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>2. Property</Label>
                  <select required className="h-10 w-full rounded-md border px-3 text-sm" value={propertyId} onChange={(e) => { setPropertyId(e.target.value); setSourceIds([]) }}>
                    <option value="">Select property…</option>
                    {propsQ.data?.items.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.nameEn}</option>)}
                  </select>
                </div>
                <div className="space-y-1"><Label>3. Reason *</Label><Input required minLength={3} placeholder="Reason for transformation" value={reason} onChange={(e) => setReason(e.target.value)} /></div>
              </div>

              {propertyId && (
                <div className="space-y-2">
                  <Label>4. Select Source Unit(s) ({sourceIds.length} selected · Total: {sourceTotal} m²)</Label>
                  <div className="flex flex-wrap gap-2">
                    {availableUnits.map((u) => {
                      const active = sourceIds.includes(u.id)
                      const blocked = u.hasActiveExternalObligation || u.legalLock
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => toggleSource(u.id)}
                          className={`rounded-lg border px-3 py-1.5 text-xs ${active ? 'border-emerald-700 bg-emerald-700 text-white' : blocked ? 'border-red-300 bg-red-50 text-red-800' : 'border-emerald-900/15 bg-white'}`}
                        >
                          {u.unitNumber} ({u.totalAreaSqm} m²){blocked ? ' [Locked]' : ''}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>5. Define Resulting Unit(s) (Total: {resultTotal} m² · Diff: {diffSqm} m² / {diffPct}%)</Label>
                  {type === 'SPLIT' && (
                    <Button type="button" size="sm" variant="outline" className="gap-1" onClick={() => setResults([...results, { unitNumber: '', nameEn: '', nameAr: '', totalAreaSqm: '', netAreaSqm: '' }])}>
                      <Plus className="h-3.5 w-3.5" />Add Unit
                    </Button>
                  )}
                </div>
                {results.map((r, i) => (
                  <div key={i} className="grid gap-2 rounded-lg border border-emerald-900/10 p-3 sm:grid-cols-6">
                    <Input required placeholder="Unit #" value={r.unitNumber} onChange={(e) => { const next = [...results]; next[i].unitNumber = e.target.value; setResults(next) }} />
                    <Input required placeholder="Name EN" value={r.nameEn} onChange={(e) => { const next = [...results]; next[i].nameEn = e.target.value; setResults(next) }} />
                    <Input required dir="rtl" placeholder="الاسم AR" value={r.nameAr} onChange={(e) => { const next = [...results]; next[i].nameAr = e.target.value; setResults(next) }} />
                    <Input required type="number" step="0.01" placeholder="Total m²" value={r.totalAreaSqm} onChange={(e) => { const next = [...results]; next[i].totalAreaSqm = e.target.value; setResults(next) }} />
                    <Input required type="number" step="0.01" placeholder="Net m²" value={r.netAreaSqm} onChange={(e) => { const next = [...results]; next[i].netAreaSqm = e.target.value; setResults(next) }} />
                    {type === 'SPLIT' && results.length > 2 && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => setResults(results.filter((_, idx) => idx !== i))}><Trash2 className="h-4 w-4 text-red-600" /></Button>
                    )}
                  </div>
                ))}
              </div>

              <Button type="submit" disabled={!propertyId || sourceIds.length === 0}>Submit Transformation</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Property</TableHead><TableHead>Areas (Src → Res)</TableHead><TableHead>Diff %</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {(transQ.data ?? []).length > 0 ? transQ.data?.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="text-xs">{t.transformationDate}</TableCell>
                <TableCell><Badge variant="outline">{t.transformationType}</Badge></TableCell>
                <TableCell className="text-xs">{t.property.code}</TableCell>
                <TableCell className="text-xs">{t.sourceTotalAreaSqm} → {t.resultTotalAreaSqm} m²</TableCell>
                <TableCell className="text-xs">{t.areaDiffPercent}% (tol {t.tolerancePercentSnapshot}%)</TableCell>
                <TableCell><Badge>{t.status}</Badge></TableCell>
                <TableCell className="flex gap-1">
                  {t.status === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'approvals.request.approve') && (
                    <>
                      <Button size="sm" onClick={async () => { try { await reviewUnitTransformationFn({ data: { id: t.id, decision: 'APPROVE' } }); await queryClient.invalidateQueries({ queryKey: ['pm'] }); toast.success('Executed.') } catch (err) { toast.error(err instanceof Error ? err.message : 'Failed') } }}>Approve</Button>
                      <Button size="sm" variant="destructive" onClick={async () => { await reviewUnitTransformationFn({ data: { id: t.id, decision: 'REJECT' } }); await queryClient.invalidateQueries({ queryKey: ['pm'] }) }}>Reject</Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            )) : <TableRow><TableCell colSpan={7} className="h-24 text-center text-sm text-emerald-900/55">No transformations recorded yet.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
