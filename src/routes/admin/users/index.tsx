import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Mail, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { queryKeys } from '@/core/query/query-keys'
import { inviteUserFn, listInvitationsFn, listUsersFn, revokeInvitationFn } from '@/modules/identity/interface/server-fns'
import { listRolesFn } from '@/modules/rbac/interface/server-fns'

export const Route = createFileRoute('/admin/users/')({
  component: UsersListPage,
})

function UsersListPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [inviteOpen, setInviteOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([])
  const [inviteLink, setInviteLink] = useState<string | null>(null)

  const usersQ = useQuery({ queryKey: queryKeys.users(adminUser.activeCompanyId), queryFn: () => listUsersFn({ data: {} }) })
  const invitesQ = useQuery({ queryKey: queryKeys.invitations(adminUser.activeCompanyId), queryFn: () => listInvitationsFn() })
  const rolesQ = useQuery({ queryKey: queryKeys.roles(adminUser.activeCompanyId), queryFn: () => listRolesFn({ data: {} }) })

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await inviteUserFn({ data: { email, roleIds: selectedRoleIds, expiresInHours: 72 } })
      await queryClient.invalidateQueries({ queryKey: ['identity'] })
      setInviteLink(res.acceptUrl)
      toast.success(res.reused ? 'Reused existing idempotent invitation' : 'Invitation created')
      setEmail('')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send invite')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Accounts & Invitations"
        subtitle="Integrated with Supabase Auth — zero custom password storage."
        actions={
          <Dialog open={inviteOpen} onOpenChange={(v) => { setInviteOpen(v); if (!v) setInviteLink(null) }}>
            <DialogTrigger asChild><Button className="gap-1.5"><Mail className="h-4 w-4" />Invite User</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Invite User Account</DialogTitle></DialogHeader>
              {inviteLink ? (
                <div className="space-y-3">
                  <p className="text-sm text-emerald-900">Invitation created. Share this one-time link if email delivery is offline:</p>
                  <div className="flex gap-2">
                    <Input readOnly value={inviteLink} className="font-mono text-xs" />
                    <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(inviteLink); toast.success('Copied!') }}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                  <DialogFooter><Button onClick={() => setInviteOpen(false)}>Done</Button></DialogFooter>
                </div>
              ) : (
                <form onSubmit={handleInvite} className="space-y-4">
                  <div className="space-y-1.5"><Label>Email *</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                  <div className="space-y-1.5">
                    <Label>Initial Roles</Label>
                    <div className="max-h-44 overflow-y-auto rounded-md border p-2 space-y-1.5">
                      {rolesQ.data?.map((r) => (
                        <label key={r.id} className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={selectedRoleIds.includes(r.id)}
                            onChange={(e) =>
                              setSelectedRoleIds((prev) =>
                                e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id),
                              )
                            }
                          />
                          <span>{r.nameEn} <span className="text-emerald-900/50">({r.scopeType})</span></span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
                    <Button type="submit">Create Invitation</Button>
                  </DialogFooter>
                </form>
              )}
            </DialogContent>
          </Dialog>
        }
      />

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Accounts ({usersQ.data?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="invitations">Invitations ({invitesQ.data?.length ?? 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <div className="rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>User</TableHead><TableHead>Roles</TableHead><TableHead>Linked Employee</TableHead><TableHead>Last Login</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {usersQ.data?.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell><div className="font-medium">{u.displayName}</div><div className="text-xs text-emerald-900/60">{u.email}</div></TableCell>
                    <TableCell className="text-xs">{u.roleAssignments.map((ra) => ra.role.nameEn).join(', ') || '—'}</TableCell>
                    <TableCell className="text-xs">{u.employeeLinks[0]?.employee.fullNameEn ?? 'Unlinked'}</TableCell>
                    <TableCell className="text-xs">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never'}</TableCell>
                    <TableCell><StatusBadge status={u.accountStatus} /></TableCell>
                    <TableCell><Link to="/admin/users/$id" params={{ id: u.id }} className="text-xs font-medium text-emerald-700 hover:underline">Manage</Link></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="invitations">
          <div className="rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Invited By</TableHead><TableHead>Expires</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {invitesQ.data?.length ? invitesQ.data.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-medium text-sm">{inv.email}</TableCell>
                    <TableCell className="text-xs">{inv.invitedBy.email}</TableCell>
                    <TableCell className="text-xs">{new Date(inv.expiresAt).toLocaleString()}</TableCell>
                    <TableCell><StatusBadge status={inv.status} /></TableCell>
                    <TableCell>
                      {inv.status === 'PENDING' && (
                        <Button size="sm" variant="ghost" onClick={async () => { await revokeInvitationFn({ data: { id: inv.id } }); await queryClient.invalidateQueries({ queryKey: ['identity'] }); toast.success('Invitation revoked') }}>
                          Revoke
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                )) : <TableRow><TableCell colSpan={5} className="py-8 text-center text-xs text-emerald-900/60">No invitations yet.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
