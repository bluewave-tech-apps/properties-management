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
import { getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { createFeatureDefinitionFn, listFeatureDefinitionsFn } from '@/modules/properties/interface/pm-catalog-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/features')({
  component: FeaturesPage,
})

const DATA_TYPES = ['TEXT', 'NUMBER', 'BOOLEAN', 'DATE'] as const

function FeaturesPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('features.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    categoryEn: 'Specifications',
    categoryAr: 'المواصفات',
    code: '',
    nameEn: '',
    nameAr: '',
    dataType: 'TEXT' as (typeof DATA_TYPES)[number],
    unitLabel: '',
  })

  const listQ = useQuery({ queryKey: queryKeys.pmFeatures(adminUser.activeCompanyId), queryFn: () => listFeatureDefinitionsFn() })
  const dataTypeLabels = t('enums.featureDataType', { returnObjects: true }) as Record<string, string>
  const targetLabels = t('enums.targetType', { returnObjects: true }) as Record<string, string>

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createFeatureDefinitionFn({
        data: {
          ...form,
          unitLabel: form.unitLabel || null,
          applicableTargets: ['PROPERTY', 'BUILDING', 'UNIT'],
        },
      })
      await queryClient.invalidateQueries({ queryKey: ['pm', 'features'] })
      setOpen(false)
      setForm({ ...form, code: '', nameEn: '', nameAr: '', unitLabel: '' })
      toast.success(t('features.createdToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('features.title')}
        subtitle={t('features.subtitle')}
        actions={
          hasClientPermission(adminUser, 'properties.feature.manage') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="gap-1.5"><Plus className="h-4 w-4" />{t('features.add')}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t('features.dialogTitle')}</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>{t('features.fields.code')} *</Label>
                      <Input
                        dir="ltr"
                        required
                        placeholder="balcony_area"
                        value={form.code}
                        onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('features.fields.dataType')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={form.dataType}
                        onChange={(e) => setForm({ ...form, dataType: e.target.value as (typeof DATA_TYPES)[number] })}
                      >
                        {DATA_TYPES.map((dt) => (
                          <option key={dt} value={dt}>{t(`enums.featureDataType.${dt}`)}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t('features.fields.nameEn')} *</Label>
                      <Input dir="ltr" required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('features.fields.nameAr')} *</Label>
                      <Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('features.fields.categoryEn')}</Label>
                      <Input dir="ltr" required value={form.categoryEn} onChange={(e) => setForm({ ...form, categoryEn: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('features.fields.unitLabel')}</Label>
                      <Input
                        placeholder={t('features.fields.unitLabelPlaceholder')}
                        value={form.unitLabel}
                        onChange={(e) => setForm({ ...form, unitLabel: e.target.value })}
                      />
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

      <div className="rounded-xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('features.columns.feature')}</TableHead>
              <TableHead>{t('features.columns.category')}</TableHead>
              <TableHead>{t('features.columns.type')}</TableHead>
              <TableHead>{t('features.columns.unit')}</TableHead>
              <TableHead>{t('features.columns.targets')}</TableHead>
              <TableHead>{t('features.columns.scope')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {listQ.data?.map((f) => (
              <TableRow key={f.id}>
                <TableCell>
                  <p className="font-medium">{pickLocalized(f.nameEn, f.nameAr, locale)}</p>
                  <p className="font-mono text-[11px] text-cobalt" dir="ltr">{f.code}</p>
                </TableCell>
                <TableCell className="text-xs">{pickLocalized(f.categoryEn, f.categoryAr, locale)}</TableCell>
                <TableCell><Badge variant="outline">{dataTypeLabels[f.dataType] ?? f.dataType}</Badge></TableCell>
                <TableCell className="text-xs">{f.unitLabel ?? '—'}</TableCell>
                <TableCell className="text-xs">
                  {f.applicableTargets.map((target) => targetLabels[target] ?? target).join(', ')}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{f.companyId ? t('enums.scope.company') : t('enums.scope.global')}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
