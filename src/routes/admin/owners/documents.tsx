import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Download, ShieldAlert, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/ui/status-badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import { createSignedUploadUrlFn, getSignedReadUrlFn } from '@/modules/storage/interface/server-fns'
import { listOwnersDirectoryFn } from '@/modules/owners/interface/owners-fns'
import {
  archiveOwnerDocumentFn,
  createOwnerDocumentFn,
  listOwnerDocumentsFn,
  listOwnerDocumentTypesFn,
  verifyOwnerDocumentFn,
} from '@/modules/owners/interface/financials-docs-fns'

export const Route = createFileRoute('/admin/owners/documents')({
  component: OwnerDocumentsPage,
})

function OwnerDocumentsPage() {
  const { adminUser } = Route.useRouteContext()
  const qc = useQueryClient()
  const [expiringOnly, setExpiringOnly] = useState(false)
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [form, setForm] = useState({
    ownerId: '',
    documentTypeId: '',
    titleEn: '',
    titleAr: '',
    referenceNumber: '',
    expiryDate: '',
  })

  const docsQ = useQuery({
    queryKey: queryKeys.ownerDocuments(adminUser.activeCompanyId, { expiringOnly }),
    queryFn: () => listOwnerDocumentsFn({ data: { expiringOnly } }),
  })
  const typesQ = useQuery({ queryKey: ['owners', 'doc-types'], queryFn: () => listOwnerDocumentTypesFn() })
  const ownersQ = useQuery({ queryKey: queryKeys.ownersList(adminUser.activeCompanyId, { page: 1, pageSize: 100 }), queryFn: () => listOwnersDirectoryFn({ data: { page: 1, pageSize: 100 } }) })

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) { toast.error('Select a file first.'); return }
    setUploading(true)
    try {
      const signed = await createSignedUploadUrlFn({
        data: {
          fileName: file.name,
          mimeType: file.type || 'application/pdf',
          sizeBytes: file.size,
          entityType: 'owner_document',
          entityId: form.ownerId,
          isPublic: false,
        },
      })
      const putRes = await fetch(signed.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'application/pdf' },
        body: file,
      })
      if (!putRes.ok) throw new Error('File upload failed.')

      await createOwnerDocumentFn({
        data: {
          targetType: 'OWNER',
          targetId: form.ownerId,
          documentTypeId: form.documentTypeId || typesQ.data?.[0]?.id!,
          titleEn: form.titleEn,
          titleAr: form.titleAr,
          referenceNumber: form.referenceNumber || undefined,
          expiryDate: form.expiryDate || undefined,
          fileAttachmentId: signed.attachmentId,
        },
      })
      await qc.invalidateQueries({ queryKey: ['owners'] })
      setOpen(false); setFile(null)
      toast.success('Private owner document uploaded.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const handleDownload = async (attachmentId: string) => {
    try {
      const signed = await getSignedReadUrlFn({ data: { attachmentId } })
      window.open(signed.url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Download denied')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owner Documents Vault"
        subtitle="Private encrypted-bucket storage for IDs, title deeds, POAs, bank proofs, and court orders with audited signed downloads."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs">
              <input type="checkbox" checked={expiringOnly} onChange={(e) => setExpiringOnly(e.target.checked)} />
              Expiring / Expired Only
            </label>
            {hasClientPermission(adminUser, 'owners.document.upload') && (
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild><Button size="sm" className="gap-1.5"><Upload className="h-4 w-4" /> Upload Document</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Upload Private Owner Document</DialogTitle></DialogHeader>
                  <form onSubmit={handleUpload} className="space-y-3">
                    <div>
                      <Label>Owner *</Label>
                      <select required className="h-10 w-full rounded-md border px-2 text-sm" value={form.ownerId} onChange={(e) => setForm({ ...form, ownerId: e.target.value })}>
                        <option value="">Select owner...</option>
                        {(ownersQ.data?.items ?? []).map((o) => <option key={o.id} value={o.id}>{o.nameEn}</option>)}
                      </select>
                    </div>
                    <div>
                      <Label>Document Category *</Label>
                      <select className="h-10 w-full rounded-md border px-2 text-sm" value={form.documentTypeId || typesQ.data?.[0]?.id || ''} onChange={(e) => setForm({ ...form, documentTypeId: e.target.value })}>
                        {(typesQ.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.nameEn} ({t.categoryEn})</option>)}
                      </select>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div><Label>Title (EN) *</Label><Input required value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} /></div>
                      <div><Label>Title (AR) *</Label><Input dir="rtl" required value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} /></div>
                      <div><Label>Reference #</Label><Input value={form.referenceNumber} onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })} /></div>
                      <div><Label>Expiry Date</Label><Input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></div>
                    </div>
                    <div><Label>File (PDF, Image, DOC, XLS ≤ 25 MB) *</Label><Input type="file" required onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                      <Button type="submit" disabled={uploading}>{uploading ? 'Uploading...' : 'Upload'}</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        }
      />

      <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader><TableRow><TableHead>Document</TableHead><TableHead>Category</TableHead><TableHead>Linked Entity</TableHead><TableHead>Expiry</TableHead><TableHead>Verification</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
          <TableBody>
            {(docsQ.data ?? []).length === 0 ? (
              <TableRow><TableCell colSpan={6} className="h-24 text-center text-sm text-emerald-900/55">No owner documents found.</TableCell></TableRow>
            ) : docsQ.data?.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="text-xs font-medium">{d.titleEn}<div className="font-mono text-[10px] text-emerald-900/55">{d.referenceNumber ?? `v${d.currentVersionNo}`}</div></TableCell>
                <TableCell><Badge variant="outline" className="text-[10px]">{d.documentType.nameEn}</Badge></TableCell>
                <TableCell className="text-xs">{d.owner?.nameEn ?? d.ownershipTransfer?.transferNumber ?? d.ownershipGroup?.nameEn ?? '—'}</TableCell>
                <TableCell className="font-mono text-xs">
                  {d.expiryDate ?? '—'}
                  {(d.expiryState === 'EXPIRED' || d.expiryState === 'EXPIRING_SOON') && (
                    <Badge className={`ms-1.5 text-[10px] ${d.expiryState === 'EXPIRED' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                      <ShieldAlert className="me-0.5 h-3 w-3" /> {d.expiryState}
                    </Badge>
                  )}
                </TableCell>
                <TableCell><StatusBadge status={d.verificationStatus} /></TableCell>
                <TableCell className="flex flex-wrap gap-1.5">
                  {d.versions[0] && hasClientPermission(adminUser, 'owners.document.download') && (
                    <Button size="sm" variant="outline" onClick={() => handleDownload(d.versions[0].fileAttachment.id)}><Download className="h-3.5 w-3.5" /></Button>
                  )}
                  {d.verificationStatus === 'PENDING' && hasClientPermission(adminUser, 'owners.document.verify') && (
                    <Button size="sm" variant="outline" onClick={async () => { try { await verifyOwnerDocumentFn({ data: { id: d.id, decision: 'VERIFIED' } }); await qc.invalidateQueries({ queryKey: ['owners'] }); toast.success('Document verified.') } catch (e) { toast.error(e instanceof Error ? e.message : 'SoD denied') } }}>
                      <CheckCircle2 className="me-1 h-3.5 w-3.5" /> Verify
                    </Button>
                  )}
                  {hasClientPermission(adminUser, 'owners.document.delete') && (
                    <Button size="sm" variant="ghost" onClick={async () => { const reason = window.prompt('Archive reason:'); if (!reason) return; try { await archiveOwnerDocumentFn({ data: { id: d.id, reason } }); await qc.invalidateQueries({ queryKey: ['owners'] }); toast.success('Archived.') } catch (e) { toast.error(e instanceof Error ? e.message : 'Retention locked') } }}>
                      <Trash2 className="h-3.5 w-3.5 text-red-700" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
