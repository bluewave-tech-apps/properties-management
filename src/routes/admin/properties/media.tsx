import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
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
import { queryKeys } from '@/core/query/query-keys'
import { listPmPropertiesFn } from '@/modules/properties/interface/pm-properties-fns'
import {
  createPropertyMediaFn,
  listMediaCategoriesFn,
  listPropertyMediaFn,
  publishPropertyMediaFn,
  reviewPropertyMediaFn,
} from '@/modules/properties/interface/pm-docs-media-fns'

export const Route = createFileRoute('/admin/properties/media')({
  component: MediaLibraryPage,
})

function MediaLibraryPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    propertyId: '',
    categoryId: '',
    mediaType: 'IMAGE' as 'IMAGE' | 'VIDEO' | 'FLOOR_PLAN' | 'VIRTUAL_TOUR' | 'OTHER',
    externalUrl: '',
    titleEn: '',
    visibility: 'PUBLIC' as 'INTERNAL' | 'PUBLIC',
    isPrimary: false,
  })

  const mediaQ = useQuery({ queryKey: queryKeys.pmMedia(adminUser.activeCompanyId), queryFn: () => listPropertyMediaFn({ data: {} }) })
  const catsQ = useQuery({ queryKey: queryKeys.pmMediaCategories(adminUser.activeCompanyId), queryFn: () => listMediaCategoriesFn() })
  const propsQ = useQuery({ queryKey: queryKeys.pmProperties(adminUser.activeCompanyId, { pageSize: 100 }), queryFn: () => listPmPropertiesFn({ data: { pageSize: 100 } }) })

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
      toast.success('Media item added.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add media')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Property Media Library"
        subtitle="Manage images, videos, floor plans, virtual tours, primary selection, approval, and publishing."
        actions={
          hasClientPermission(adminUser, 'properties.media.upload') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />Add Media</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Add Media Item</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Property *</Label>
                    <select required className="h-10 w-full rounded-md border px-3 text-sm" value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value })}>
                      <option value="">Select property…</option>
                      {propsQ.data?.items.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.nameEn}</option>)}
                    </select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Category</Label>
                      <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                        <option value="">None</option>
                        {catsQ.data?.map((c) => <option key={c.id} value={c.id}>{c.nameEn}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Type</Label>
                      <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.mediaType} onChange={(e) => setForm({ ...form, mediaType: e.target.value as typeof form.mediaType })}>
                        {['IMAGE', 'VIDEO', 'FLOOR_PLAN', 'VIRTUAL_TOUR', 'OTHER'].map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1"><Label>Title</Label><Input value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Media URL *</Label><Input type="url" required placeholder="https://…" value={form.externalUrl} onChange={(e) => setForm({ ...form, externalUrl: e.target.value })} /></div>
                  <div className="flex items-center justify-between text-sm">
                    <select className="h-9 rounded-md border px-2 text-xs" value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value as 'INTERNAL' | 'PUBLIC' })}>
                      <option value="INTERNAL">INTERNAL</option>
                      <option value="PUBLIC">PUBLIC</option>
                    </select>
                    <label className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={form.isPrimary} onChange={(e) => setForm({ ...form, isPrimary: e.target.checked })} />
                      Primary Image
                    </label>
                  </div>
                  <DialogFooter><Button type="submit">Save Media</Button></DialogFooter>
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
              <div className="aspect-[16/9] bg-surface-subtle"><img src={m.externalUrl} alt={m.altText ?? m.titleEn ?? ''} className="h-full w-full object-cover" /></div>
            )}
            <CardContent className="space-y-2 pt-4 text-xs">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline">{m.mediaType}</Badge>
                {m.isPrimary && <Badge>Primary</Badge>}
                <Badge variant="outline">{m.visibility}</Badge>
                <Badge variant={m.approvalStatus === 'APPROVED' ? 'default' : 'outline'}>{m.approvalStatus}</Badge>
              </div>
              <p className="font-medium text-foreground">{m.titleEn ?? 'Untitled media'}</p>
              <p className="text-muted-foreground">{m.property?.code ?? m.building?.code ?? m.unit?.code}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {m.approvalStatus === 'PENDING_APPROVAL' && hasClientPermission(adminUser, 'properties.media.approve') && (
                  <Button size="sm" onClick={async () => { await reviewPropertyMediaFn({ data: { id: m.id, decision: 'APPROVE' } }); await refresh() }}>Approve</Button>
                )}
                {m.approvalStatus === 'APPROVED' && hasClientPermission(adminUser, 'properties.media.publish') && (
                  <Button size="sm" variant="outline" onClick={async () => { try { await publishPropertyMediaFn({ data: { id: m.id, isPublished: !m.isPublished, visibility: 'PUBLIC' } }); await refresh() } catch (err) { toast.error(err instanceof Error ? err.message : 'Failed') } }}>
                    {m.isPublished ? 'Unpublish' : 'Publish'}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )) : <p className="text-sm text-muted-foreground">No media items uploaded yet.</p>}
      </div>
    </div>
  )
}
