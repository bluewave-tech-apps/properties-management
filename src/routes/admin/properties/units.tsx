import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { formatNumber, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import {
  changeUnitStatusFn,
  createUnitFn,
  listBuildingsFn,
  listFloorsFn,
  listUnitsFn,
} from '@/modules/properties/interface/pm-structure-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/units')({
  component: UnitsPage,
})

const UNIT_TYPES = ['APARTMENT', 'VILLA', 'OFFICE', 'SHOP', 'WAREHOUSE', 'STUDIO', 'PENTHOUSE', 'LAND_PLOT', 'PARKING', 'OTHER'] as const
const AVAILABILITY_STATUSES = ['AVAILABLE', 'RESERVED', 'OCCUPIED', 'RENTED', 'SOLD', 'OFF_MARKET', 'BLOCKED'] as const
const OPERATIONAL_STATUSES = ['ACTIVE', 'INACTIVE', 'UNDER_MAINTENANCE', 'TRANSFORMED', 'ARCHIVED'] as const

function UnitsPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('unitManager.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [filterAvail, setFilterAvail] = useState('')
  const [filterOp, setFilterOp] = useState('')
  const [q, setQ] = useState('')
  const [form, setForm] = useState({
    propertyId: '',
    buildingId: '',
    floorId: '',
    unitNumber: '',
    nameEn: '',
    nameAr: '',
    unitType: 'APARTMENT' as (typeof UNIT_TYPES)[number],
    totalAreaSqm: '120',
    netAreaSqm: '105',
    bedrooms: '',
    bathrooms: '',
  })

  const unitsQ = useQuery({
    queryKey: queryKeys.pmUnits(adminUser.activeCompanyId, { q, filterAvail, filterOp }),
    queryFn: () =>
      listUnitsFn({
        data: {
          q: q || undefined,
          availabilityStatus: (filterAvail || undefined) as never,
          operationalStatus: (filterOp || undefined) as never,
        },
      }),
  })
  const propsQ = useQuery({
    queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, { pageSize: 100 }),
    queryFn: () => listPmPropertiesFn({ data: { pageSize: 100 } }),
  })
  const bldQ = useQuery({
    queryKey: queryKeys.pmBuildings(adminUser.activeCompanyId, form.propertyId || null),
    queryFn: () => listBuildingsFn({ data: form.propertyId ? { propertyId: form.propertyId } : {} }),
    enabled: open,
  })
  const flrQ = useQuery({
    queryKey: queryKeys.pmFloors(adminUser.activeCompanyId, form.buildingId || null),
    queryFn: () => listFloorsFn({ data: form.buildingId ? { buildingId: form.buildingId } : {} }),
    enabled: open && Boolean(form.buildingId),
  })

  const unitTypeLabels = t('enums.unitType', { returnObjects: true }) as Record<string, string>
  const availabilityLabels = t('enums.unitAvailability', { returnObjects: true }) as Record<string, string>
  const operationalLabels = t('enums.unitOperational', { returnObjects: true }) as Record<string, string>
  const conditionLabels = t('enums.unitCondition', { returnObjects: true }) as Record<string, string>
  const legalLabels = t('enums.unitLegal', { returnObjects: true }) as Record<string, string>

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createUnitFn({
        data: {
          propertyId: form.propertyId,
          buildingId: form.buildingId || null,
          floorId: form.floorId || null,
          unitNumber: form.unitNumber,
          nameEn: form.nameEn,
          nameAr: form.nameAr,
          unitType: form.unitType,
          totalAreaSqm: Number(form.totalAreaSqm),
          netAreaSqm: Number(form.netAreaSqm),
          bedrooms: form.bedrooms ? Number(form.bedrooms) : null,
          bathrooms: form.bathrooms ? Number(form.bathrooms) : null,
        },
      })
      await queryClient.invalidateQueries({ queryKey: ['pm'] })
      setOpen(false)
      toast.success(t('unitManager.createdToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('unitManager.title')}
        subtitle={t('unitManager.subtitle')}
        actions={
          hasClientPermission(adminUser, 'properties.unit.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="gap-1.5"><Plus className="h-4 w-4" />{t('unitManager.add')}</Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>{t('unitManager.dialogTitle')}</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1 sm:col-span-2">
                      <Label>{t('unitManager.fields.property')} *</Label>
                      <select
                        required
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={form.propertyId}
                        onChange={(e) => setForm({ ...form, propertyId: e.target.value, buildingId: '', floorId: '' })}
                      >
                        <option value="">{t('unitManager.fields.selectProperty')}</option>
                        {propsQ.data?.items.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} — {pickLocalized(p.nameEn, p.nameAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t('unitManager.fields.building')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={form.buildingId}
                        onChange={(e) => setForm({ ...form, buildingId: e.target.value, floorId: '' })}
                      >
                        <option value="">{t('unitManager.fields.directUnit')}</option>
                        {bldQ.data?.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.code} — {pickLocalized(b.nameEn, b.nameAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t('unitManager.fields.floor')}</Label>
                      <select
                        disabled={!form.buildingId}
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={form.floorId}
                        onChange={(e) => setForm({ ...form, floorId: e.target.value })}
                      >
                        <option value="">{t('app.none', { ns: 'common' })}</option>
                        {flrQ.data?.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.code} — {pickLocalized(f.nameEn, f.nameAr, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t('unitManager.fields.unitNumber')} *</Label>
                      <Input dir="ltr" required value={form.unitNumber} onChange={(e) => setForm({ ...form, unitNumber: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('unitManager.fields.unitType')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={form.unitType}
                        onChange={(e) => setForm({ ...form, unitType: e.target.value as (typeof UNIT_TYPES)[number] })}
                      >
                        {UNIT_TYPES.map((ut) => (
                          <option key={ut} value={ut}>{t(`enums.unitType.${ut}`)}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t('unitManager.fields.nameEn')} *</Label>
                      <Input dir="ltr" required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('unitManager.fields.nameAr')} *</Label>
                      <Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('unitManager.fields.totalAreaSqm')} *</Label>
                      <Input dir="ltr" type="number" step="0.01" required value={form.totalAreaSqm} onChange={(e) => setForm({ ...form, totalAreaSqm: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('unitManager.fields.netAreaSqm')} *</Label>
                      <Input dir="ltr" type="number" step="0.01" required value={form.netAreaSqm} onChange={(e) => setForm({ ...form, netAreaSqm: e.target.value })} />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                      {t('app.cancel', { ns: 'common' })}
                    </Button>
                    <Button type="submit">{t('app.create', { ns: 'common' })}</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="flex flex-wrap gap-3 rounded-xl border border-border bg-surface p-4">
        <Input
          placeholder={t('unitManager.searchPlaceholder')}
          className="max-w-xs"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          className="h-10 rounded-md border px-3 text-sm"
          value={filterAvail}
          onChange={(e) => setFilterAvail(e.target.value)}
        >
          <option value="">{t('unitManager.anyAvailability')}</option>
          {AVAILABILITY_STATUSES.map((s) => (
            <option key={s} value={s}>{t(`enums.unitAvailability.${s}`)}</option>
          ))}
        </select>
        <select
          className="h-10 rounded-md border px-3 text-sm"
          value={filterOp}
          onChange={(e) => setFilterOp(e.target.value)}
        >
          <option value="">{t('unitManager.anyOperational')}</option>
          {OPERATIONAL_STATUSES.map((s) => (
            <option key={s} value={s}>{t(`enums.unitOperational.${s}`)}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('unitManager.columns.code')}</TableHead>
              <TableHead>{t('unitManager.columns.unit')}</TableHead>
              <TableHead>{t('unitManager.columns.hierarchy')}</TableHead>
              <TableHead>{t('unitManager.columns.area')}</TableHead>
              <TableHead>{t('unitManager.columns.physical')}</TableHead>
              <TableHead>{t('unitManager.columns.operational')}</TableHead>
              <TableHead>{t('unitManager.columns.legal')}</TableHead>
              <TableHead>{t('unitManager.columns.availability')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(unitsQ.data?.items ?? []).length > 0 ? unitsQ.data?.items.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-mono text-xs" dir="ltr">{u.code}</TableCell>
                <TableCell>
                  <p className="font-medium">{u.unitNumber}</p>
                  <p className="text-xs text-muted-foreground">{unitTypeLabels[u.unitType] ?? u.unitType}</p>
                </TableCell>
                <TableCell className="text-xs" dir="ltr">
                  {u.property.code}{u.building ? ` / ${u.building.code}` : ''}{u.floor ? ` / ${u.floor.code}` : ''}
                </TableCell>
                <TableCell className="text-xs">
                  {formatNumber(u.totalAreaSqm, locale)} {t('units.sqm')}{' '}
                  {t('units.netSuffix', { value: formatNumber(u.netAreaSqm, locale) })}
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="text-[10px]">
                    {conditionLabels[u.physicalCondition] ?? u.physicalCondition}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge className="text-[10px]">
                    {operationalLabels[u.operationalStatus] ?? u.operationalStatus}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={u.legalStatus === 'CLEAR' ? 'outline' : 'destructive'} className="text-[10px]">
                    {legalLabels[u.legalStatus] ?? u.legalStatus}
                  </Badge>
                </TableCell>
                <TableCell>
                  {hasClientPermission(adminUser, 'properties.unit.change_status') && u.operationalStatus === 'ACTIVE' ? (
                    <select
                      className="h-7 rounded border px-1.5 text-[11px]"
                      value={u.availabilityStatus}
                      onChange={async (e) => {
                        try {
                          await changeUnitStatusFn({
                            data: {
                              id: u.id,
                              dimension: 'AVAILABILITY',
                              value: e.target.value,
                              reason: t('unitManager.statusChangeReason'),
                            },
                          })
                          await queryClient.invalidateQueries({ queryKey: ['pm'] })
                          toast.success(t('unitManager.statusUpdatedToast'))
                        } catch (err) {
                          toast.error(translateError(err, t))
                        }
                      }}
                    >
                      {AVAILABILITY_STATUSES.map((s) => (
                        <option key={s} value={s}>{t(`enums.unitAvailability.${s}`)}</option>
                      ))}
                    </select>
                  ) : (
                    <Badge variant="outline" className="text-[10px]">
                      {availabilityLabels[u.availabilityStatus] ?? u.availabilityStatus}
                    </Badge>
                  )}
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center text-sm text-muted-foreground">
                  {t('unitManager.empty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
