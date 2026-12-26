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
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import { listPropertyTypesFn, upsertPropertyTypeFn } from '@/modules/properties/interface/pm-catalog-fns'

export const Route = createFileRoute('/admin/properties/types')({
  component: PropertyTypesPage,
})

function PropertyTypesPage() {
  const { adminUser } = Route.useRouteContext()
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
      setForm({ code: '', nameEn: '', nameAr: '', allowsBuildings: true, allowsDirectUnits: true, requiresFloors: false, requiresOwnerRegistration: false, requiresValuation: false })
      toast.success('Property type saved.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save type')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Property Types Configuration"
        subtitle="Configurable rules driving building/unit/floor structure, owner registration, and valuation requirements."
        actions={
          hasClientPermission(adminUser, 'properties.type.manage') && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />Add Type</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Create Company Property Type</DialogTitle></DialogHeader>
                <form onSubmit={handleSave} className="space-y-3">
                  <div className="space-y-1"><Label>Code *</Label><Input required placeholder="logistics_park" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })} /></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1"><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
                    <div className="space-y-1"><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
                  </div>
                  <div className="space-y-2 pt-2">
                    {(
                      [
                        ['allowsBuildings', 'Allows Buildings'],
                        ['allowsDirectUnits', 'Allows Direct Units'],
                        ['requiresFloors', 'Requires Floors'],
                        ['requiresOwnerRegistration', 'Requires Owner Registration'],
                        ['requiresValuation', 'Requires Valuation'],
                      ] as const
                    ).map(([k, label]) => (
                      <div key={k} className="flex items-center justify-between text-sm">
                        <Label>{label}</Label>
                        <Switch checked={form[k]} onCheckedChange={(v) => setForm({ ...form, [k]: v })} />
                      </div>
                    ))}
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit">Save</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )
        }
      />

      <div className="overflow-x-auto rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Scope</TableHead><TableHead>Buildings</TableHead><TableHead>Direct Units</TableHead><TableHead>Floors Req</TableHead><TableHead>Owner Req</TableHead><TableHead>Valuation Req</TableHead></TableRow></TableHeader>
          <TableBody>
            {typesQ.data?.map((t) => (
              <TableRow key={t.id}>
                <TableCell><p className="font-medium">{t.nameEn} / {t.nameAr}</p><p className="font-mono text-[11px] text-emerald-700">{t.code}</p></TableCell>
                <TableCell><Badge variant="outline">{t.companyId ? 'Company' : 'Global'}</Badge></TableCell>
                <TableCell className="text-xs">{t.allowsBuildings ? 'Yes' : 'No'}</TableCell>
                <TableCell className="text-xs">{t.allowsDirectUnits ? 'Yes' : 'No'}</TableCell>
                <TableCell className="text-xs">{t.requiresFloors ? 'Yes' : 'No'}</TableCell>
                <TableCell className="text-xs">{t.requiresOwnerRegistration ? 'Yes' : 'No'}</TableCell>
                <TableCell className="text-xs">{t.requiresValuation ? 'Yes' : 'No'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
