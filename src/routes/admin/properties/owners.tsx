import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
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
import { queryKeys } from '@/core/query/query-keys'
import { createOwnerFn, listOwnersFn } from '@/modules/properties/interface/pm-properties-fns'

export const Route = createFileRoute('/admin/properties/owners')({
  component: OwnersPage,
})

function OwnersPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ ownerType: 'INDIVIDUAL' as 'INDIVIDUAL' | 'COMPANY', nameEn: '', nameAr: '', email: '', phone: '', nationalOrRegMasked: '' })

  const ownersQ = useQuery({ queryKey: queryKeys.pmOwners(adminUser.activeCompanyId), queryFn: () => listOwnersFn() })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createOwnerFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['pm', 'owners'] })
      setOpen(false)
      setForm({ ownerType: 'INDIVIDUAL', nameEn: '', nameAr: '', email: '', phone: '', nationalOrRegMasked: '' })
      toast.success('Owner registered.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create owner')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Property Owners (Ownership Bridge)"
        subtitle="Minimal company-scoped owner registry ready for future extension by the full Owners & Ownership module."
        actions={
          hasClientPermission(adminUser, 'properties.owner.manage') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />Register Owner</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Register Owner</DialogTitle></DialogHeader>
                <form onSubmit={handleCreate} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Type</Label>
                    <select className="h-10 w-full rounded-md border px-3 text-sm" value={form.ownerType} onChange={(e) => setForm({ ...form, ownerType: e.target.value as 'INDIVIDUAL' | 'COMPANY' })}>
                      <option value="INDIVIDUAL">Individual</option>
                      <option value="COMPANY">Company</option>
                    </select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                  </div>
                  <div className="space-y-1"><Label>Masked ID / Reg #</Label><Input value={form.nationalOrRegMasked} onChange={(e) => setForm({ ...form, nationalOrRegMasked: e.target.value })} /></div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit">Save Owner</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Contact</TableHead><TableHead>Active Properties</TableHead></TableRow></TableHeader>
          <TableBody>
            {(ownersQ.data ?? []).length > 0 ? ownersQ.data?.map((o) => (
              <TableRow key={o.id}>
                <TableCell className="font-mono text-xs">{o.code}</TableCell>
                <TableCell><p className="font-medium">{o.nameEn}</p><p className="text-xs text-emerald-900/55">{o.nameAr}</p></TableCell>
                <TableCell><Badge variant="outline">{o.ownerType}</Badge></TableCell>
                <TableCell className="text-xs">{o.email ?? '—'} · {o.phone ?? '—'}</TableCell>
                <TableCell className="text-xs">{o._count.ownerships}</TableCell>
              </TableRow>
            )) : <TableRow><TableCell colSpan={5} className="h-24 text-center text-sm text-emerald-900/55">No owners registered yet.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
