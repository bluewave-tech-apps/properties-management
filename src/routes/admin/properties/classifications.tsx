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
import { createClassificationFn, listClassificationsFn } from '@/modules/properties/interface/pm-catalog-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/classifications')({
  component: ClassificationsPage,
})

function ClassificationsPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('classifications.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ parentId: '', code: '', nameEn: '', nameAr: '' })

  const listQ = useQuery({ queryKey: queryKeys.pmClassifications(adminUser.activeCompanyId), queryFn: () => listClassificationsFn() })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createClassificationFn({ data: { parentId: form.parentId || null, code: form.code, nameEn: form.nameEn, nameAr: form.nameAr } })
      await queryClient.invalidateQueries({ queryKey: ['pm', 'classifications'] })
      setOpen(false)
      setForm({ parentId: '', code: '', nameEn: '', nameAr: '' })
      toast.success(t('classifications.createdToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('classifications.title')}
        subtitle={t('classifications.subtitle')}
        actions={
          hasClientPermission(adminUser, 'properties.classification.manage') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="gap-1.5"><Plus className="h-4 w-4" />{t('classifications.add')}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t('classifications.dialogTitle')}</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>{t('classifications.fields.parent')}</Label>
                    <select
                      className="h-10 w-full rounded-md border px-3 text-sm"
                      value={form.parentId}
                      onChange={(e) => setForm({ ...form, parentId: e.target.value })}
                    >
                      <option value="">{t('classifications.fields.rootNode')}</option>
                      {listQ.data?.map((c) => (
                        <option key={c.id} value={c.id}>
                          {'— '.repeat(c.depth)}{pickLocalized(c.nameEn, c.nameAr, locale)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>{t('classifications.fields.code')} *</Label>
                    <Input
                      dir="ltr"
                      required
                      placeholder="waterfront"
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>{t('classifications.fields.nameEn')} *</Label>
                      <Input dir="ltr" required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t('classifications.fields.nameAr')} *</Label>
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
              <TableHead>{t('classifications.columns.name')}</TableHead>
              <TableHead>{t('classifications.columns.code')}</TableHead>
              <TableHead>{t('classifications.columns.depth')}</TableHead>
              <TableHead>{t('classifications.columns.scope')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {listQ.data?.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">
                  {'— '.repeat(c.depth)}{pickLocalized(c.nameEn, c.nameAr, locale)}
                  <span className="ms-1.5 text-xs text-muted-foreground">
                    ({locale === 'AR' ? c.nameEn : c.nameAr})
                  </span>
                </TableCell>
                <TableCell className="font-mono text-xs" dir="ltr">{c.code}</TableCell>
                <TableCell className="text-xs">{formatInteger(c.depth, locale)}</TableCell>
                <TableCell>
                  <Badge variant="outline">{c.companyId ? t('enums.scope.company') : t('enums.scope.global')}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
