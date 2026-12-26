import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import {
  createPropertyMediaFn,
  listMediaCategoriesFn,
  listPropertyMediaFn,
  publishPropertyMediaFn,
  reviewPropertyMediaFn,
} from '@/modules/properties/interface/pm-docs-media-fns'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'

export const Route = createFileRoute('/admin/properties/media')({
  component: MediaLibraryPage,
})

const MEDIA_TYPES = ['IMAGE', 'VIDEO', 'FLOOR_PLAN', 'VIRTUAL_TOUR', 'OTHER'] as const

function MediaLibraryPage() {
  const { adminUser } = Route.useRouteContext()
  const { t } = useTranslation(['properties', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  useLocalizedDocumentTitle(`${t('media.title')} — ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    propertyId: '',
    categoryId: '',
    mediaType: 'IMAGE' as (typeof MEDIA_TYPES)[number],
    externalUrl: '',
    titleEn: '',
    visibility: 'PUBLIC' as 'INTERNAL' | 'PUBLIC',
    isPrimary: false,
  })

  const mediaQ = useQuery({ queryKey: queryKeys.pmMedia(adminUser.activeCompanyId), queryFn: () => listPropertyMediaFn({ data: {} }) })
  const catsQ = useQuery({ queryKey: queryKeys.pmMediaCategories(adminUser.activeCompanyId), queryFn: () => listMediaCategoriesFn() })
  const propsQ = useQuery({
    queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, { pageSize: 100 }),
    queryFn: () => listPmPropertiesFn({ data: { pageSize: 100 } }),
  })

  const mediaTypeLabels = t('enums.mediaType', { returnObjects: true }) as Record<string, string>
  const visibilityLabels = t('enums.visibility', { returnObjects: true }) as Record<string, string>
  const approvalLabels = t('enums.approvalStatus', { returnObjects: true }) as Record<string, string>

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['pm', 'media'] })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createPropertyMediaFn({
        data: {
          targetType: 'PROPERTY',
          targetId: form.propertyId,
          categoryId: form.categoryId || null,
          mediaType: form.mediaType,
          externalUrl: form.externalUrl,
          titleEn: form.titleEn || undefined,
          visibility: form.visibility,
          isPrimary: form.isPrimary,
        },
      })
      await refresh()
      setOpen(false)
      setForm({ ...form, externalUrl: '', titleEn: '', isPrimary: false })
      toast.success(t('media.createdToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('media.title')}
        subtitle={t('media.subtitle')}
        actions={
          hasClientPermission(adminUser, 'properties.media.upload') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="gap-1.5"><Plus className="h-4 w-4" />{t('media.add')}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t('media.dialogTitle')}</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>{t('media.fields.property')} *</Label>
                    <select
                      required
                      className="h-10 w-full rounded-md border px-3 text-sm"
                      value={form.propertyId}
                      onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
                    >
                      <option value="">{t('media.fields.selectProperty')}</option>
                      {propsQ.data?.items.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {pickLocalized(p.nameEn, p.nameAr, locale)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>{t('media.fields.category')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={form.categoryId}
                        onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                      >
                        <option value="">{t('app.none', { ns: 'common' })}</option>
                        {catsQ.data?.map((c) => (
                          <option key={c.id} value={c.id}>{pickLocalized(c.nameEn, c.nameAr, locale)}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>{t('media.fields.type')}</Label>
                      <select
                        className="h-10 w-full rounded-md border px-3 text-sm"
                        value={form.mediaType}
                        onChange={(e) => setForm({ ...form, mediaType: e.target.value as (typeof MEDIA_TYPES)[number] })}
                      >
                        {MEDIA_TYPES.map((mt) => (
                          <option key={mt} value={mt}>{t(`enums.mediaType.${mt}`)}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>{t('media.fields.title')}</Label>
                    <Input value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label>{t('media.fields.url')} *</Label>
                    <Input
                      dir="ltr"
                      type="url"
                      required
                      placeholder={t('media.fields.urlPlaceholder')}
                      value={form.externalUrl}
                      onChange={(e) => setForm({ ...form, externalUrl: e.target.value })}
                    />
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <select
                      className="h-9 rounded-md border px-2 text-xs"
                      value={form.visibility}
                      onChange={(e) => setForm({ ...form, visibility: e.target.value as 'INTERNAL' | 'PUBLIC' })}
                    >
                      <option value="INTERNAL">{t('enums.visibility.INTERNAL')}</option>
                      <option value="PUBLIC">{t('enums.visibility.PUBLIC')}</option>
                    </select>
                    <label className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={form.isPrimary} onChange={(e) => setForm({ ...form, isPrimary: e.target.checked })} />
                      {t('media.primaryImage')}
                    </label>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                      {t('app.cancel', { ns: 'common' })}
                    </Button>
                    <Button type="submit">{t('media.save')}</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(mediaQ.data ?? []).length > 0 ? mediaQ.data?.map((m) => (
          <Card key={m.id} className="overflow-hidden">
            {m.mediaType === 'IMAGE' && m.externalUrl && (
              <div className="aspect-[16/9] bg-surface-subtle">
                <img
                  src={m.externalUrl}
                  alt={m.altText ?? pickLocalized(m.titleEn, m.titleAr, locale)}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <CardContent className="space-y-2 pt-4 text-xs">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline">{mediaTypeLabels[m.mediaType] ?? m.mediaType}</Badge>
                {m.isPrimary && <Badge>{t('media.primary')}</Badge>}
                <Badge variant="outline">{visibilityLabels[m.visibility] ?? m.visibility}</Badge>
                <Badge variant={m.approvalStatus === 'APPROVED' ? 'default' : 'outline'}>
                  {approvalLabels[m.approvalStatus] ?? m.approvalStatus}
                </Badge>
              </div>
              <p className="font-medium text-foreground">
                {pickLocalized(m.titleEn, m.titleAr, locale) || t('media.untitled')}
              </p>
              <p className="text-muted-foreground" dir="ltr">
                {m.property?.code ?? m.building?.code ?? m.unit?.code}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {m.approvalStatus === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'properties.media.approve') && (
                  <Button
                    size="sm"
                    onClick={async () => {
                      try {
                        await reviewPropertyMediaFn({ data: { id: m.id, decision: 'APPROVE' } })
                        await refresh()
                      } catch (err) {
                        toast.error(translateError(err, t))
                      }
                    }}
                  >
                    {t('media.approve')}
                  </Button>
                )}
                {m.approvalStatus === 'APPROVED' && hasClientPermission(adminUser, 'properties.media.publish') && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await publishPropertyMediaFn({ data: { id: m.id, isPublished: !m.isPublished, visibility: 'PUBLIC' } })
                        await refresh()
                      } catch (err) {
                        toast.error(translateError(err, t))
                      }
                    }}
                  >
                    {m.isPublished ? t('media.unpublish') : t('media.publish')}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )) : <p className="text-sm text-muted-foreground">{t('media.empty')}</p>}
      </div>
    </div>
  )
}
