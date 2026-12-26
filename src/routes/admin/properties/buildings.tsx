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
import { formatInteger, formatNumber, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import { archiveBuildingFn, createBuildingFn, listBuildingsFn } from '@/modules/properties/interface/pm-structure-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/buildings')({
  component: BuildingsPage,
})

function BuildingsPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('buildings.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ propertyId: '', nameEn: '', nameAr: '', totalAreaSqm: '', floorsCount: '0' })

  const bldQ = useQuery({ queryKey: queryKeys.pmBuildings(adminUser.activeCompanyId), queryFn: () => listBuildingsFn({ data: {} }) })
  const propsQ = useQuery({
    queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, { pageSize: 100 }),
    queryFn: () => listPmPropertiesFn({ data: { pageSize: 100 } }),
  })

  const statusLabels = t('enums.buildingStatus', { returnObjects: true }) as Record<string, string>

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createBuildingFn({
        data: {
          propertyId: form.propertyId,
          nameEn: form.nameEn,
          nameAr: form.nameAr,
          totalAreaSqm: form.totalAreaSqm ? Number(form.totalAreaSqm) : null,
          floorsCount: Number(form.floorsCount || 0),
        },
      })
      await queryClient.invalidateQueries({ queryKey: ['pm'] })
      setOpen(false)
      setForm({ propertyId: '', nameEn: '', nameAr: '', totalAreaSqm: '', floorsCount: '0' })
      toast.success(t('buildings.createdToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('buildings.title')}
        subtitle={t('buildings.subtitle')}
        actions={
          hasClientPermission(adminUser, 'properties.building.create') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="gap-1.5"><Plus className="h-4 w-4" />{t('buildings.add')}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t('buildings.dialogTitle')}</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>{t('buildings.fields.property')} *</Label>
                    <select
                      required
                      className="h-10 w-full rounded-md border px-3 text-sm"
                      value={form.propertyId}
                      onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                    >
                      <option value="">{t('buildings.fields.selectProperty')}</option>
                      {propsQ.data?.items.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {pickLocalized(p.nameEn, p.nameAr, locale)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>{t('buildings.fields.nameEn')} *</Label>
                      <Input dir="ltr" required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('buildings.fields.nameAr')} *</Label>
                      <Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('buildings.fields.totalAreaSqm')}</Label>
                      <Input dir="ltr" type="number" step="0.01" min="0.01" value={form.totalAreaSqm} onChange={(e) => setForm({ ...form, totalAreaSqm: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('buildings.fields.plannedFloors')}</Label>
                      <Input dir="ltr" type="number" min={0} value={form.floorsCount} onChange={(e) => setForm({ ...form, floorsCount: e.target.value })} />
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
              <TableHead>{t('buildings.columns.code')}</TableHead>
              <TableHead>{t('buildings.columns.building')}</TableHead>
              <TableHead>{t('buildings.columns.property')}</TableHead>
              <TableHead>{t('buildings.columns.floors')}</TableHead>
              <TableHead>{t('buildings.columns.units')}</TableHead>
              <TableHead>{t('buildings.columns.area')}</TableHead>
              <TableHead>{t('buildings.columns.status')}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {(bldQ.data ?? []).length > 0 ? bldQ.data?.map((b) => (
              <TableRow key={b.id}>
                <TableCell className="font-mono text-xs" dir="ltr">{b.code}</TableCell>
                <TableCell className="font-medium">{pickLocalized(b.nameEn, b.nameAr, locale)}</TableCell>
                <TableCell className="text-xs">
                  <span dir="ltr">{b.property.code}</span> — {pickLocalized(b.property.nameEn, b.property.nameAr, locale)}
                </TableCell>
                <TableCell className="text-xs">{formatInteger(b._count.floors, locale)}</TableCell>
                <TableCell className="text-xs">{formatInteger(b._count.units, locale)}</TableCell>
                <TableCell className="text-xs">
                  {b.totalAreaSqm ? `${formatNumber(b.totalAreaSqm, locale)} ${t('units.sqm')}` : '—'}
                </TableCell>
                <TableCell><Badge variant="outline">{statusLabels[b.status] ?? b.status}</Badge></TableCell>
                <TableCell>
                  {b.status !== 'ARCHIVED' && hasClientPermission(adminUser, 'properties.building.archive') && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        try {
                          await archiveBuildingFn({ data: { id: b.id, reason: t('buildings.archiveReason') } })
                          await queryClient.invalidateQueries({ queryKey: ['pm'] })
                          toast.success(t('buildings.archivedToast'))
                        } catch (err) {
                          toast.error(translateError(err, t))
                        }
                      }}
                    >
                      {t('buildings.archive')}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={8} className="h-24 text-center text-sm text-muted-foreground">
                  {t('buildings.empty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
