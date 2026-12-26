import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, UsersRound } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Card, CardContent } from '@/components/ui/card'
import { queryKeys } from '@/core/query/query-keys'
import { createTeamFn, listTeamsFn } from '@/modules/organization/interface/server-fns'

export const Route = createFileRoute('/admin/teams/')({
  component: TeamsListPage,
})

function TeamsListPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ code: '', nameEn: '', nameAr: '', description: '' })

  const query = useQuery({
    queryKey: queryKeys.teams(adminUser.activeCompanyId),
    queryFn: () => listTeamsFn({ data: {} }),
  })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createTeamFn({ data: form })
      await queryClient.invalidateQueries({ queryKey: ['org', 'teams'] })
      setOpen(false)
      setForm({ code: '', nameEn: '', nameAr: '', description: '' })
      toast.success('Team created')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create team')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teams"
        subtitle="Cross-department and cross-branch operational teams with membership history."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button className="gap-1.5"><Plus className="h-4 w-4" />Create Team</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create Team</DialogTitle></DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1.5"><Label>Code *</Label><Input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></div>
                <div className="space-y-1.5"><Label>Name (EN) *</Label><Input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></div>
                <div className="space-y-1.5"><Label>Name (AR) *</Label><Input dir="rtl" required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} /></div>
                <div className="space-y-1.5"><Label>Description</Label><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button type="submit">Create</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {query.data?.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {query.data.map((t) => (
            <Card key={t.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-emerald-700">{t.code}</span>
                    <h3 className="text-base font-semibold text-emerald-950">{t.nameEn}</h3>
                    <p className="text-xs text-emerald-900/60">{t.nameAr}</p>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
                <p className="text-xs text-emerald-900/70">
                  {t._count.members} active members {t.leader ? `· Leader: ${t.leader.fullNameEn}` : ''}
                </p>
                <Button variant="outline" size="sm" className="w-full" asChild>
                  <Link to="/admin/teams/$id" params={{ id: t.id }}>Manage Team</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState icon={<UsersRound className="h-5 w-5" />} title="No teams created yet" />
      )}
    </div>
  )
}
