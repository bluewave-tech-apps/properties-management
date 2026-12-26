import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { queryKeys } from '@/core/query/query-keys'
import { PermissionsMatrix } from '@/modules/rbac/presentation/permissions-matrix'
import { getRoleFn, listPermissionCatalogFn, saveRolePermissionsMatrixFn } from '@/modules/rbac/interface/server-fns'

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

      <PermissionsMatrix
        key={`${role.id}-${initialIds.join(',')}`}
        modules={catalogQ.data}
        initialSelectedIds={initialIds}
        canEdit={canEdit}
        saving={saving}
        onSave={handleSave}
      />
    </div>
  )
}
