import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { queryKeys } from '@/core/query/query-keys'
import {
  assignRoleFn,
  listRoleAssignmentsFn,
  listRolesFn,
  revokeRoleAssignmentFn,
} from '@/modules/rbac/interface/server-fns'
import { listUsersFn } from '@/modules/identity/interface/server-fns'
import { listDataScopesFn } from '@/modules/data-scopes/interface/server-fns'

export const Route = createFileRoute('/admin/rbac/assignments')({
  component: RoleAssignmentsPage,
})

function RoleAssignmentsPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [userProfileId, setUserProfileId] = useState('')
  const [roleId, setRoleId] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().slice(0, 10))
  const [scopeIds, setScopeIds] = useState<string[]>([])
  const [reason, setReason] = useState('')

  const assignsQ = useQuery({ queryKey: queryKeys.roleAssignments(adminUser.activeCompanyId), queryFn: () => listRoleAssignmentsFn({ data: {} }) })
  const usersQ = useQuery({ queryKey: queryKeys.users(adminUser.activeCompanyId), queryFn: () => listUsersFn({ data: {} }) })
  const rolesQ = useQuery({ queryKey: queryKeys.roles(adminUser.activeCompanyId), queryFn: () => listRolesFn({ data: {} }) })
  const scopesQ = useQuery({ queryKey: queryKeys.dataScopes(adminUser.activeCompanyId), queryFn: () => listDataScopesFn() })

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await assignRoleFn({ data: { userProfileId, roleId, effectiveFrom, dataScopeIds: scopeIds, reason } })
      await queryClient.invalidateQueries({ queryKey: ['rbac'] })
      setReason('')
      setScopeIds([])
      toast.success('Role assigned & permissions cache invalidated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Assignment failed')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Role Assignments & Data Scope Binding" subtitle="Workflow D: Assign time-bound roles with attached data scopes." />

      <Card>
        <CardHeader><CardTitle className="text-base">Assign Role to User</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleAssign} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label>User *</Label>
              <select required className="h-10 w-full rounded-md border px-3 text-sm" value={userProfileId} onChange={(e) => setUserProfileId(e.target.value)}>
                <option value="">Select user…</option>
                {usersQ.data?.map((u) => <option key={u.id} value={u.id}>{u.displayName} ({u.email})</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Role *</Label>
              <select required className="h-10 w-full rounded-md border px-3 text-sm" value={roleId} onChange={(e) => setRoleId(e.target.value)}>
                <option value="">Select role…</option>
                {rolesQ.data?.map((r) => <option key={r.id} value={r.id}>{r.nameEn} ({r.scopeType})</option>)}
              </select>
            </div>
            <div className="space-y-1"><Label>Effective From *</Label><Input type="date" required value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} /></div>
            <div className="space-y-1"><Label>Reason</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Initial onboarding..." /></div>
            {scopesQ.data && scopesQ.data.length > 0 && (
              <div className="col-span-full space-y-1">
                <Label>Attach Data Scopes</Label>
                <div className="flex flex-wrap gap-3 rounded-md border p-2.5">
                  {scopesQ.data.map((s) => (
                    <label key={s.id} className="flex items-center gap-1.5 text-xs">
                      <input type="checkbox" checked={scopeIds.includes(s.id)} onChange={(e) => setScopeIds((prev) => e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id))} />
                      <span>{s.nameEn} ({s.scopeType})</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="col-span-full flex justify-end"><Button type="submit">Assign Role</Button></div>
          </form>
        </CardContent>
      </Card>

      <div className="rounded-xl border border-emerald-900/10 bg-white">
        <Table>
          <TableHeader><TableRow><TableHead>User</TableHead><TableHead>Role</TableHead><TableHead>Company</TableHead><TableHead>Scopes</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {assignsQ.data?.map((a) => (
              <TableRow key={a.id}>
                <TableCell><div className="font-medium text-sm">{a.userProfile.displayName}</div><div className="text-xs text-emerald-900/60">{a.userProfile.email}</div></TableCell>
                <TableCell className="text-xs font-semibold">{a.role.nameEn}</TableCell>
                <TableCell className="text-xs">{a.company?.legalNameEn ?? 'Platform'}</TableCell>
                <TableCell className="text-xs">{a.scopes.map((s) => s.dataScope.nameEn).join(', ') || 'Default'}</TableCell>
                <TableCell><StatusBadge status={a.status} /></TableCell>
                <TableCell>
                  {a.status === 'ACTIVE' && (
                    <Button variant="ghost" size="sm" onClick={async () => { await revokeRoleAssignmentFn({ data: { id: a.id } }); await queryClient.invalidateQueries({ queryKey: ['rbac'] }); toast.success('Role revoked') }}>
                      Revoke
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
