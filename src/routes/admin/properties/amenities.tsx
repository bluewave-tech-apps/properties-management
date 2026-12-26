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
import { createAmenityDefinitionFn, listAmenitiesFn } from '@/modules/properties/interface/pm-catalog-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/amenities')({
  component: AmenitiesPage,
})

function AmenitiesPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('amenities.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ categoryId: '', code: '', nameEn: '', nameAr: '' })

  const listQ = useQuery({ queryKey: queryKeys.pmAmenities(adminUser.activeCompanyId), queryFn: () => listAmenitiesFn() })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createAmenityDefinitionFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['pm', 'amenities'] })
      setOpen(false)
      setForm({ categoryId: '', code: '', nameEn: '', nameAr: '' })
      toast.success(t('amenities.createdToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('amenities.title')}
        subtitle={t('amenities.subtitle')}
        actions={
          hasClientPermission(adminUser, 'properties.amenity.manage') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="gap-1.5"><Plus className="h-4 w-4" />{t('amenities.add')}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t('amenities.dialogTitle')}</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>{t('amenities.fields.category')} *</Label>
                    <select
                      required
                      className="h-10 w-full rounded-md border px-3 text-sm"
                      value={form.categoryId}
                      onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    >
                      <option value="">{t('amenities.fields.selectCategory')}</option>
                      {listQ.data?.categories.map((c) => (
                        <option key={c.id} value={c.id}>{pickLocalized(c.nameEn, c.nameAr, locale)}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>{t('amenities.fields.code')} *</Label>
                    <Input
                      dir="ltr"
                      required
                      placeholder="rooftop_lounge"
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>{t('amenities.fields.nameEn')} *</Label>
                      <Input dir="ltr" required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('amenities.fields.nameAr')} *</Label>
                      <Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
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
              <TableHead>{t('amenities.columns.amenity')}</TableHead>
              <TableHead>{t('amenities.columns.category')}</TableHead>
              <TableHead>{t('amenities.columns.code')}</TableHead>
              <TableHead>{t('amenities.columns.scope')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {listQ.data?.definitions.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="font-medium">
                  {pickLocalized(a.nameEn, a.nameAr, locale)}
                  <span className="ms-1.5 text-xs text-muted-foreground">
                    ({locale === 'AR' ? a.nameEn : a.nameAr})
                  </span>
                </TableCell>
                <TableCell className="text-xs">{pickLocalized(a.category.nameEn, a.category.nameAr, locale)}</TableCell>
                <TableCell className="font-mono text-xs" dir="ltr">{a.code}</TableCell>
                <TableCell>
                  <Badge variant="outline">{a.companyId ? t('enums.scope.company') : t('enums.scope.global')}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
