import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import { PermissionsMatrix } from '@/modules/rbac/presentation/permissions-matrix'
import {
  getRoleFn,
  listPermissionCatalogFn,
  listRoleAuditHistoryFn,
  saveRolePermissionsMatrixFn,
} from '@/modules/rbac/interface/server-fns'

export const Route = createFileRoute('/admin/rbac/roles/$id')({
  component: RoleMatrixPage,
})

function RoleMatrixPage() {
  const { id } = Route.useParams()
  const { adminUser } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const [saving, setSaving] = useState(false)

  const roleQ = useQuery({ queryKey: queryKeys.role(id), queryFn: () => getRoleFn({ data: { id } }) })
  const catalogQ = useQuery({ queryKey: queryKeys.permissions(), queryFn: () => listPermissionCatalogFn() })
  const canViewAudit = hasClientPermission(adminUser, 'audit.log.view')
  const auditQ = useQuery({
    queryKey: ['rbac', 'role-audit', id],
    queryFn: () => listRoleAuditHistoryFn({ data: { roleId: id } }),
    enabled: canViewAudit,
  })

  if (roleQ.isLoading || catalogQ.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-emerald-900/10" />
  const role = roleQ.data
  if (!role || !catalogQ.data) return <div className="text-sm text-red-700">Role not found.</div>

  const initialIds = role.rolePermissions.map((rp) => rp.permissionId)
  const canEdit = hasClientPermission(adminUser, 'rbac.permission.manage')

  const handleSave = async (permissionIds: string[]) => {
    setSaving(true)
    try {
      await saveRolePermissionsMatrixFn({ data: { roleId: role.id, permissionIds } })
      await queryClient.invalidateQueries({ queryKey: ['rbac'] })
      toast.success('Role permissions matrix saved and cache invalidated.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save permissions')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${role.nameEn} (${role.code})`}
        subtitle={`${role.nameAr} · Rank ${role.hierarchyRank} · ${role.roleAssignments.length} active user(s)`}
        actions={
          <>
            <Badge variant={role.scopeType === 'PLATFORM' ? 'default' : 'outline'}>{role.scopeType}</Badge>
            <Button variant="outline" size="sm" asChild><Link to="/admin/rbac">Back to Roles</Link></Button>
          </>
        }
      />

      <Tabs defaultValue="matrix">
        <TabsList>
          <TabsTrigger value="matrix">Permissions Matrix</TabsTrigger>
          <TabsTrigger value="users">Assigned Users ({role.roleAssignments.length})</TabsTrigger>
          {canViewAudit && <TabsTrigger value="audit">Audit History</TabsTrigger>}
        </TabsList>

        <TabsContent value="matrix" className="pt-4">
          <PermissionsMatrix
            key={`${role.id}-${initialIds.join(',')}`}
            modules={catalogQ.data}
            initialSelectedIds={initialIds}
            canEdit={canEdit}
            saving={saving}
            onSave={handleSave}
          />
        </TabsContent>

        <TabsContent value="users" className="pt-4">
          <div className="rounded-xl border border-emerald-900/10 bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Display Name</TableHead><TableHead>Email</TableHead></TableRow></TableHeader>
              <TableBody>
                {role.roleAssignments.length > 0 ? role.roleAssignments.map((ra) => (
                  <TableRow key={ra.id}>
                    <TableCell className="font-medium">{ra.userProfile.displayName}</TableCell>
                    <TableCell className="text-xs">{ra.userProfile.email}</TableCell>
                  </TableRow>
                )) : (
                  <TableRow><TableCell colSpan={2} className="h-20 text-center text-sm text-emerald-900/50">No active users assigned.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {canViewAudit && (
          <TabsContent value="audit" className="pt-4">
            <div className="rounded-xl border border-emerald-900/10 bg-white">
              <Table>
                <TableHeader><TableRow><TableHead>Action</TableHead><TableHead>Actor</TableHead><TableHead>Timestamp</TableHead><TableHead>Reason</TableHead></TableRow></TableHeader>
                <TableBody>
                  {(auditQ.data ?? []).length > 0 ? auditQ.data?.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-mono text-xs">{a.action}</TableCell>
                      <TableCell className="text-xs">{a.actorEmail ?? 'system'}</TableCell>
                      <TableCell className="text-xs">{new Date(a.createdAt).toLocaleString()}</TableCell>
                      <TableCell className="text-xs">{a.reason ?? '—'}</TableCell>
                    </TableRow>
                  )) : (
                    <TableRow><TableCell colSpan={4} className="h-20 text-center text-sm text-emerald-900/50">No audit records yet.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
