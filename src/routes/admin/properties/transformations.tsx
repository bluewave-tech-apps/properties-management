import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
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
import {
  formatDate,
  formatInteger,
  formatNumber,
  getSiteName,
  pickLocalized,
  translateError,
} from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import {
  executeUnitTransformationFn,
  listUnitTransformationsFn,
  listUnitsFn,
  reviewUnitTransformationFn,
} from '@/modules/properties/interface/pm-structure-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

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
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('transformations.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const queryClient = useQueryClient()
  const [type, setType] = useState<'SPLIT' | 'MERGE'>('SPLIT')
  const [propertyId, setPropertyId] = useState('')
  const [sourceIds, setSourceIds] = useState<string[]>([])
  const [reason, setReason] = useState('')
  const [results, setResults] = useState<DraftResultUnit[]>([
    { unitNumber: '', nameEn: '', nameAr: '', totalAreaSqm: '', netAreaSqm: '' },
    { unitNumber: '', nameEn: '', nameAr: '', totalAreaSqm: '', netAreaSqm: '' },
  ])

  const propsQ = useQuery({
    queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, { pageSize: 100 }),
    queryFn: () => listPmPropertiesFn({ data: { pageSize: 100 } }),
  })
  const unitsQ = useQuery({
    queryKey: queryKeys.pmUnits(adminUser.activeCompanyId, { propertyId }),
    queryFn: () => listUnitsFn({ data: { propertyId, operationalStatus: 'ACTIVE', pageSize: 100 } }),
    enabled: Boolean(propertyId),
  })
  const transQ = useQuery({
    queryKey: queryKeys.pmTransformations(adminUser.activeCompanyId),
    queryFn: () => listUnitTransformationsFn({ data: {} }),
  })

  const transTypeShortLabels = t('enums.transformationTypeShort', { returnObjects: true }) as Record<string, string>
  const transStatusLabels = t('enums.transformationStatus', { returnObjects: true }) as Record<string, string>

  const availableUnits = unitsQ.data?.items ?? []
  const sourceTotal = sourceIds.reduce(
    (sum, sid) => sum + (availableUnits.find((u) => u.id === sid)?.totalAreaSqm ?? 0),
    0,
  )
  const resultTotal = results.reduce((sum, r) => sum + Number(r.totalAreaSqm || 0), 0)
  const diffSqm = Math.round((resultTotal - sourceTotal) * 100) / 100
  const diffPct = sourceTotal > 0 ? (Math.abs(diffSqm) / sourceTotal) * 100 : 0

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
      toast.success(
        t('transformations.createdToast', {
          status: transStatusLabels[res.status] ?? res.status,
        }),
      )
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const canCreate =
    hasClientPermission(adminUser, 'properties.unit.split') ||
    hasClientPermission(adminUser, 'properties.unit.merge')

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('transformations.title')}
        subtitle={t('transformations.subtitle')}
      />

      {canCreate && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shuffle className="h-4 w-4 text-cobalt" />
              {t('transformations.wizardTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label>{t('transformations.stepOperation')}</Label>
                  <select
                    className="h-10 w-full rounded-md border px-3 text-sm"
                    value={type}
                    onChange={(e) => {
                      const next = e.target.value as 'SPLIT' | 'MERGE'
                      setType(next)
                      setSourceIds([])
                      setResults(
                        next === 'SPLIT'
                          ? [
                              { unitNumber: '', nameEn: '', nameAr: '', totalAreaSqm: '', netAreaSqm: '' },
                              { unitNumber: '', nameEn: '', nameAr: '', totalAreaSqm: '', netAreaSqm: '' },
                            ]
                          : [{ unitNumber: '', nameEn: '', nameAr: '', totalAreaSqm: '', netAreaSqm: '' }],
                      )
                    }}
                  >
                    <option value="SPLIT">{t('enums.transformationType.SPLIT')}</option>
                    <option value="MERGE">{t('enums.transformationType.MERGE')}</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>{t('transformations.stepProperty')}</Label>
                  <select
                    required
                    className="h-10 w-full rounded-md border px-3 text-sm"
                    value={propertyId}
                    onChange={(e) => { setPropertyId(e.target.value); setSourceIds([]) }}
                  >
                    <option value="">{t('transformations.selectProperty')}</option>
                    {propsQ.data?.items.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {pickLocalized(p.nameEn, p.nameAr, locale)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>{t('transformations.stepReason')} *</Label>
                  <Input
                    required
                    minLength={3}
                    placeholder={t('transformations.reasonPlaceholder')}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </div>
              </div>

              {propertyId && (
                <div className="space-y-2">
                  <Label>
                    {t('transformations.stepSources', {
                      count: formatInteger(sourceIds.length, locale),
                      area: formatNumber(sourceTotal, locale),
                    })}
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    {availableUnits.map((u) => {
                      const active = sourceIds.includes(u.id)
                      const blocked = u.hasActiveExternalObligation || u.legalLock
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => toggleSource(u.id)}
                          className={`rounded-lg border px-3 py-1.5 text-xs ${
                            active
                              ? 'border-cobalt bg-cobalt text-white'
                              : blocked
                                ? 'border-red-300 bg-red-50 text-red-800'
                                : 'border-border bg-surface'
                          }`}
                        >
                          {u.unitNumber} ({formatNumber(u.totalAreaSqm, locale)} {t('units.sqm')})
                          {blocked ? ` ${t('transformations.locked')}` : ''}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>
                    {t('transformations.stepResults', {
                      total: formatNumber(resultTotal, locale),
                      diff: formatNumber(diffSqm, locale),
                      pct: formatNumber(diffPct, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    })}
                  </Label>
                  {type === 'SPLIT' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="gap-1"
                      onClick={() => setResults([...results, { unitNumber: '', nameEn: '', nameAr: '', totalAreaSqm: '', netAreaSqm: '' }])}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t('transformations.addResultUnit')}
                    </Button>
                  )}
                </div>
                {results.map((r, i) => (
                  <div key={i} className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-6">
                    <Input
                      dir="ltr"
                      required
                      placeholder={t('transformations.unitNumberPlaceholder')}
                      value={r.unitNumber}
                      onChange={(e) => { const next = [...results]; next[i].unitNumber = e.target.value; setResults(next) }}
                    />
                    <Input
                      dir="ltr"
                      required
                      placeholder={t('transformations.nameEnPlaceholder')}
                      value={r.nameEn}
                      onChange={(e) => { const next = [...results]; next[i].nameEn = e.target.value; setResults(next) }}
                    />
                    <Input
                      required
                      dir="rtl"
                      placeholder={t('transformations.nameArPlaceholder')}
                      value={r.nameAr}
                      onChange={(e) => { const next = [...results]; next[i].nameAr = e.target.value; setResults(next) }}
                    />
                    <Input
                      dir="ltr"
                      required
                      type="number"
                      step="0.01"
                      placeholder={t('transformations.totalSqmPlaceholder')}
                      value={r.totalAreaSqm}
                      onChange={(e) => { const next = [...results]; next[i].totalAreaSqm = e.target.value; setResults(next) }}
                    />
                    <Input
                      dir="ltr"
                      required
                      type="number"
                      step="0.01"
                      placeholder={t('transformations.netSqmPlaceholder')}
                      value={r.netAreaSqm}
                      onChange={(e) => { const next = [...results]; next[i].netAreaSqm = e.target.value; setResults(next) }}
                    />
                    {type === 'SPLIT' && results.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setResults(results.filter((_, idx) => idx !== i))}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              <Button type="submit" disabled={!propertyId || sourceIds.length === 0}>
                {t('transformations.submit')}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('transformations.columns.date')}</TableHead>
              <TableHead>{t('transformations.columns.type')}</TableHead>
              <TableHead>{t('transformations.columns.property')}</TableHead>
              <TableHead>{t('transformations.columns.areas')}</TableHead>
              <TableHead>{t('transformations.columns.diff')}</TableHead>
              <TableHead>{t('transformations.columns.status')}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {(transQ.data ?? []).length > 0 ? transQ.data?.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="text-xs">{formatDate(item.transformationDate, locale)}</TableCell>
                <TableCell>
                  <Badge variant="outline">
                    {transTypeShortLabels[item.transformationType] ?? item.transformationType}
                  </Badge>
                </TableCell>
                <TableCell className="font-mono text-xs" dir="ltr">{item.property.code}</TableCell>
                <TableCell className="text-xs">
                  {formatNumber(item.sourceTotalAreaSqm, locale)}
                  {' '}<span className="inline-block rtl:rotate-180">→</span>{' '}
                  {formatNumber(item.resultTotalAreaSqm, locale)} {t('units.sqm')}
                </TableCell>
                <TableCell className="text-xs">
                  {formatNumber(item.areaDiffPercent, locale)}%{' '}
                  {t('units.tolerance', { value: formatNumber(item.tolerancePercentSnapshot, locale) })}
                </TableCell>
                <TableCell>
                  <Badge>{transStatusLabels[item.status] ?? item.status}</Badge>
                </TableCell>
                <TableCell className="flex gap-1">
                  {item.status === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'approvals.request.approve') && (
                    <>
                      <Button
                        size="sm"
                        onClick={async () => {
                          try {
                            await reviewUnitTransformationFn({ data: { id: item.id, decision: 'APPROVE' } })
                            await queryClient.invalidateQueries({ queryKey: ['pm'] })
                            toast.success(t('transformations.executedToast'))
                          } catch (err) {
                            toast.error(translateError(err, t))
                          }
                        }}
                      >
                        {t('transformations.approve')}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={async () => {
                          try {
                            await reviewUnitTransformationFn({ data: { id: item.id, decision: 'REJECT' } })
                            await queryClient.invalidateQueries({ queryKey: ['pm'] })
                          } catch (err) {
                            toast.error(translateError(err, t))
                          }
                        }}
                      >
                        {t('transformations.reject')}
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                  {t('transformations.empty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
