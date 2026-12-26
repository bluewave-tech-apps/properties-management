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
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { listPropertyTypesFn, upsertPropertyTypeFn } from '@/modules/properties/interface/pm-catalog-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/types')({
  component: PropertyTypesPage,
})

function PropertyTypesPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('types.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    code: '',
    nameEn: '',
    nameAr: '',
    allowsBuildings: true,
    allowsDirectUnits: true,
    requiresFloors: false,
    requiresOwnerRegistration: false,
    requiresValuation: false,
  })

  const typesQ = useQuery({ queryKey: queryKeys.pmTypes(adminUser.activeCompanyId), queryFn: () => listPropertyTypesFn() })

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await upsertPropertyTypeFn({ data: { ...form, requiredFields: [] } })
      await queryClient.invalidateQueries({ queryKey: ['pm', 'types'] })
      setOpen(false)
      setForm({
        code: '',
        nameEn: '',
        nameAr: '',
        allowsBuildings: true,
        allowsDirectUnits: true,
        requiresFloors: false,
        requiresOwnerRegistration: false,
        requiresValuation: false,
      })
      toast.success(t('types.savedToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const yes = t('app.yes', { ns: 'common' })
  const no = t('app.no', { ns: 'common' })

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('types.title')}
        subtitle={t('types.subtitle')}
        actions={
          hasClientPermission(adminUser, 'properties.type.manage') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="gap-1.5"><Plus className="h-4 w-4" />{t('types.add')}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t('types.dialogTitle')}</DialogTitle></DialogHeader>
                <form onSubmit={handleSave} className="space-y-3">
                  <div className="space-y-1">
                    <Label>{t('types.fields.code')} *</Label>
                    <Input
                      dir="ltr"
                      required
                      placeholder="logistics_park"
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>{t('types.fields.nameEn')} *</Label>
                      <Input dir="ltr" required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('types.fields.nameAr')} *</Label>
                      <Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
                    </div>
                  </div>
                  <div className="space-y-2 pt-2">
                    {(
                      [
                        ['allowsBuildings', t('types.fields.allowsBuildings')],
                        ['allowsDirectUnits', t('types.fields.allowsDirectUnits')],
                        ['requiresFloors', t('types.fields.requiresFloors')],
                        ['requiresOwnerRegistration', t('types.fields.requiresOwnerRegistration')],
                        ['requiresValuation', t('types.fields.requiresValuation')],
                      ] as const
                    ).map(([k, label]) => (
                      <div key={k} className="flex items-center justify-between text-sm">
                        <Label>{label}</Label>
                        <Switch checked={form[k]} onCheckedChange={(v) => setForm({ ...form, [k]: v })} />
                      </div>
                    ))}
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                      {t('app.cancel', { ns: 'common' })}
                    </Button>
                    <Button type="submit">{t('app.save', { ns: 'common' })}</Button>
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
              <TableHead>{t('types.columns.type')}</TableHead>
              <TableHead>{t('types.columns.scope')}</TableHead>
              <TableHead>{t('types.columns.buildings')}</TableHead>
              <TableHead>{t('types.columns.directUnits')}</TableHead>
              <TableHead>{t('types.columns.floorsReq')}</TableHead>
              <TableHead>{t('types.columns.ownerReq')}</TableHead>
              <TableHead>{t('types.columns.valuationReq')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {typesQ.data?.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <p className="font-medium">{pickLocalized(item.nameEn, item.nameAr, locale)}</p>
                  <p className="font-mono text-[11px] text-cobalt" dir="ltr">{item.code}</p>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">
                    {item.companyId ? t('enums.scope.company') : t('enums.scope.global')}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs">{item.allowsBuildings ? yes : no}</TableCell>
                <TableCell className="text-xs">{item.allowsDirectUnits ? yes : no}</TableCell>
                <TableCell className="text-xs">{item.requiresFloors ? yes : no}</TableCell>
                <TableCell className="text-xs">{item.requiresOwnerRegistration ? yes : no}</TableCell>
                <TableCell className="text-xs">{item.requiresValuation ? yes : no}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
