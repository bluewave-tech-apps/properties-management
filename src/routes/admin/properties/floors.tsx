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
import { formatInteger, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { createFloorFn, listBuildingsFn, listFloorsFn } from '@/modules/properties/interface/pm-structure-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/floors')({
  component: FloorsPage,
})

const FLOOR_TYPES = ['BASEMENT', 'GROUND', 'MEZZANINE', 'REGULAR', 'ROOF', 'PENTHOUSE'] as const

function FloorsPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('floors.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    buildingId: '',
    floorNumber: '1',
    code: 'F1',
    nameEn: 'Floor 1',
    nameAr: 'الطابق 1',
    floorType: 'REGULAR' as (typeof FLOOR_TYPES)[number],
    totalAreaSqm: '',
  })

  const floorsQ = useQuery({ queryKey: queryKeys.pmFloors(adminUser.activeCompanyId), queryFn: () => listFloorsFn({ data: {} }) })
  const bldQ = useQuery({ queryKey: queryKeys.pmBuildings(adminUser.activeCompanyId), queryFn: () => listBuildingsFn({ data: {} }) })

  const floorTypeLabels = t('enums.floorType', { returnObjects: true }) as Record<string, string>

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createFloorFn({
        data: {
          buildingId: form.buildingId,
          floorNumber: Number(form.floorNumber),
          code: form.code,
          nameEn: form.nameEn,
          nameAr: form.nameAr,
          floorType: form.floorType,
          totalAreaSqm: form.totalAreaSqm ? Number(form.totalAreaSqm) : null,
        },
      })
      await queryClient.invalidateQueries({ queryKey: ['pm'] })
      setOpen(false)
      toast.success(t('floors.createdToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('floors.title')}
        subtitle={t('floors.subtitle')}
        actions={
          hasClientPermission(adminUser, 'properties.floor.manage') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="gap-1.5"><Plus className="h-4 w-4" />{t('floors.add')}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t('floors.dialogTitle')}</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>{t('floors.fields.building')} *</Label>
                    <select
                      required
                      className="h-10 w-full rounded-md border px-3 text-sm"
                      value={form.buildingId}
                      onChange={(e) => setForm({ ...form, buildingId: e.target.value })}
                    >
                      <option value="">{t('floors.fields.selectBuilding')}</option>
                      {bldQ.data?.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.property.code} / {b.code} — {pickLocalized(b.nameEn, b.nameAr, locale)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>{t('floors.fields.floorNumber')} *</Label>
                      <Input dir="ltr" type="number" required value={form.floorNumber} onChange={(e) => setForm({ ...form, floorNumber: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('floors.fields.code')} *</Label>
                      <Input dir="ltr" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('floors.fields.nameEn')} *</Label>
                      <Input dir="ltr" required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('floors.fields.nameAr')} *</Label>
                      <Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('floors.fields.floorType')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={form.floorType}
                        onChange={(e) => setForm({ ...form, floorType: e.target.value as (typeof FLOOR_TYPES)[number] })}
                      >
                        {FLOOR_TYPES.map((ft) => (
                          <option key={ft} value={ft}>{t(`enums.floorType.${ft}`)}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t('floors.fields.totalAreaSqm')}</Label>
                      <Input dir="ltr" type="number" step="0.01" min="0.01" value={form.totalAreaSqm} onChange={(e) => setForm({ ...form, totalAreaSqm: e.target.value })} />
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

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('floors.columns.propertyBuilding')}</TableHead>
              <TableHead>{t('floors.columns.number')}</TableHead>
              <TableHead>{t('floors.columns.code')}</TableHead>
              <TableHead>{t('floors.columns.name')}</TableHead>
              <TableHead>{t('floors.columns.type')}</TableHead>
              <TableHead>{t('floors.columns.units')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(floorsQ.data ?? []).length > 0 ? floorsQ.data?.map((f) => (
              <TableRow key={f.id}>
                <TableCell className="text-xs" dir="ltr">{f.building.property.code} / {f.building.code}</TableCell>
                <TableCell className="font-mono text-xs">{formatInteger(f.floorNumber, locale)}</TableCell>
                <TableCell className="font-mono text-xs" dir="ltr">{f.code}</TableCell>
                <TableCell className="font-medium">{pickLocalized(f.nameEn, f.nameAr, locale)}</TableCell>
                <TableCell><Badge variant="outline">{floorTypeLabels[f.floorType] ?? f.floorType}</Badge></TableCell>
                <TableCell className="text-xs">{formatInteger(f._count.units, locale)}</TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-sm text-muted-foreground">
                  {t('floors.empty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
