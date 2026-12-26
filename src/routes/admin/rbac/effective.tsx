import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Plus, ShieldAlert, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import { listUsersFn } from '@/modules/identity/interface/server-fns'
import {
  getEffectivePermissionsForUserFn,
  listPermissionCatalogFn,
  listUserPermissionOverridesFn,
  revokePermissionOverrideFn,
  upsertPermissionOverrideFn,
} from '@/modules/rbac/interface/server-fns'

export const Route = createFileRoute('/admin/rbac/effective')({
  component: EffectivePermissionsPage,
})

function EffectivePermissionsPage() {
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [selectedUserId, setSelectedUserId] = useState('')
  const [search, setSearch] = useState('')
  const [ovForm, setOvForm] = useState({
    permissionId: '',
    effect: 'GRANT' as 'GRANT' | 'DENY',
    effectiveFrom: new Date().toISOString().slice(0, 10),
    effectiveTo: '',
    reason: '',
  })

  const usersQ = useQuery({
    queryKey: queryKeys.users(adminUser.activeCompanyId),
    queryFn: () => listUsersFn({ data: {} }),
  })
  const catalogQ = useQuery({
    queryKey: queryKeys.permissions(),
    queryFn: () => listPermissionCatalogFn(),
  })
  const effQ = useQuery({
    queryKey: queryKeys.effectivePermissions(selectedUserId || null, adminUser.activeCompanyId),
    queryFn: () => getEffectivePermissionsForUserFn({ data: { userProfileId: selectedUserId } }),
    enabled: Boolean(selectedUserId),
  })
  const ovQ = useQuery({
    queryKey: queryKeys.overrides(selectedUserId || null, adminUser.activeCompanyId),
    queryFn: () => listUserPermissionOverridesFn({ data: { userProfileId: selectedUserId } }),
    enabled: Boolean(selectedUserId),
  })

  const canManageOverrides = hasClientPermission(adminUser, 'rbac.override.manage')
  const allPerms = (catalogQ.data ?? []).flatMap((m) =>
    m.permissions.map((p) => ({ ...p, moduleName: m.nameEn })),
  )
  const filteredPerms = allPerms.filter(
    (p) =>
      !search ||
      p.code.toLowerCase().includes(search.toLowerCase()) ||
      p.nameEn.toLowerCase().includes(search.toLowerCase()),
  )
  const effectiveSet = new Set(effQ.data?.permissions ?? [])

  const handleAddOverride = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUserId || !ovForm.permissionId) return
    try {
      await upsertPermissionOverrideFn({
        data: {
          userProfileId: selectedUserId,
          permissionId: ovForm.permissionId,
          effect: ovForm.effect,
          effectiveFrom: ovForm.effectiveFrom,
          effectiveTo: ovForm.effectiveTo || undefined,
          reason: ovForm.reason,
        },
      })
      setOvForm({ ...ovForm, permissionId: '', reason: '' })
      await queryClient.invalidateQueries({ queryKey: ['rbac'] })
      toast.success('Override saved and authorization cache invalidated.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save override')
    }
  }

  const handleRevoke = async (id: string) => {
    try {
      await revokePermissionOverrideFn({ data: { id } })
      await queryClient.invalidateQueries({ queryKey: ['rbac'] })
      toast.success('Override revoked.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to revoke override')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Effective Permissions & Overrides"
        subtitle="Inspect computed permissions (Roles + GRANT overrides - DENY overrides) and manage explicit exceptions."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin/rbac">Back to Roles</Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 pt-6">
          <div className="min-w-[260px] flex-1 space-y-1.5">
            <Label>Select User</Label>
            <select
              className="h-10 w-full rounded-md border border-emerald-900/20 bg-white px-3 text-sm"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
            >
              <option value="">Choose a user profile…</option>
              {usersQ.data?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[220px] space-y-1.5">
            <Label>Filter Permissions</Label>
            <Input
              placeholder="e.g. properties.valuation"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {selectedUserId && effQ.data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-emerald-900/70">Active Roles</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {effQ.data.roleCodes.length > 0 ? (
                  effQ.data.roleCodes.map((rc) => <Badge key={rc} variant="outline">{rc}</Badge>)
                ) : (
                  <span className="text-xs text-emerald-900/50">No active roles</span>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-emerald-900/70">Effective Permissions</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-bold text-emerald-950">{effQ.data.permissions.length}</p></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-emerald-900/70">Active Overrides</CardTitle></CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-emerald-950">
                  {(ovQ.data ?? []).filter((o) => o.status === 'ACTIVE').length}
                </p>
              </CardContent>
            </Card>
          </div>

          {canManageOverrides && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ShieldAlert className="h-4 w-4 text-emerald-700" />Add Grant / Deny Override</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={handleAddOverride} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="space-y-1 lg:col-span-2">
                    <Label>Permission</Label>
                    <select required className="h-10 w-full rounded-md border px-3 text-sm" value={ovForm.permissionId} onChange={(e) => setOvForm({ ...ovForm, permissionId: e.target.value })}>
                      <option value="">Select permission…</option>
                      {allPerms.map((p) => (
                        <option key={p.id} value={p.id}>{p.code}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>Effect</Label>
                    <select className="h-10 w-full rounded-md border px-3 text-sm" value={ovForm.effect} onChange={(e) => setOvForm({ ...ovForm, effect: e.target.value as 'GRANT' | 'DENY' })}>
                      <option value="GRANT">GRANT</option>
                      <option value="DENY">DENY (always wins)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>Effective From</Label>
                    <Input type="date" required value={ovForm.effectiveFrom} onChange={(e) => setOvForm({ ...ovForm, effectiveFrom: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label>Effective To (optional)</Label>
                    <Input type="date" value={ovForm.effectiveTo} onChange={(e) => setOvForm({ ...ovForm, effectiveTo: e.target.value })} />
                  </div>
                  <div className="space-y-1 sm:col-span-2 lg:col-span-4">
                    <Label>Reason (required for audit)</Label>
                    <Input required minLength={3} placeholder="Explain why this explicit override is needed" value={ovForm.reason} onChange={(e) => setOvForm({ ...ovForm, reason: e.target.value })} />
                  </div>
                  <div className="flex items-end">
                    <Button type="submit" className="w-full gap-1.5"><Plus className="h-4 w-4" />Save Override</Button>
                  </div>
                </form>

                {(ovQ.data ?? []).length > 0 && (
                  <div className="mt-4 rounded-lg border border-emerald-900/10">
                    <Table>
                      <TableHeader><TableRow><TableHead>Permission</TableHead><TableHead>Effect</TableHead><TableHead>Status</TableHead><TableHead>Reason</TableHead><TableHead /></TableRow></TableHeader>
                      <TableBody>
                        {ovQ.data?.map((o) => (
                          <TableRow key={o.id}>
                            <TableCell className="font-mono text-xs">{o.permission.code}</TableCell>
                            <TableCell><Badge variant={o.effect === 'DENY' ? 'destructive' : 'default'}>{o.effect}</Badge></TableCell>
                            <TableCell><Badge variant="outline">{o.status}</Badge></TableCell>
                            <TableCell className="text-xs text-emerald-900/70">{o.reason}</TableCell>
                            <TableCell>
                              {o.status === 'ACTIVE' && (
                                <Button variant="ghost" size="sm" onClick={() => handleRevoke(o.id)}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base">Computed Permission Breakdown</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Module</TableHead><TableHead>Permission</TableHead><TableHead>Decision</TableHead><TableHead>Sources</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPerms.map((p) => {
                    const allowed = effectiveSet.has(p.code)
                    const sources = effQ.data.permissionSources.filter((s) => s.code === p.code)
                    return (
                      <TableRow key={p.id}>
                        <TableCell className="text-xs">{p.moduleName}</TableCell>
                        <TableCell><p className="text-xs font-medium">{p.nameEn}</p><p className="font-mono text-[11px] text-emerald-700">{p.code}</p></TableCell>
                        <TableCell>
                          {allowed ? (
                            <Badge className="gap-1"><Check className="h-3 w-3" />Allowed</Badge>
                          ) : (
                            <Badge variant="outline" className="gap-1 text-emerald-900/50"><X className="h-3 w-3" />Denied</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="flex flex-wrap gap-1">
                            {sources.map((s, idx) => (
                              <Badge key={`${s.origin}-${idx}`} variant={s.source === 'DENY_OVERRIDE' ? 'destructive' : s.source === 'GRANT_OVERRIDE' ? 'default' : 'outline'} className="text-[10px]">
                                {s.source}: {s.origin}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
