import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { formatDateTime, formatInteger, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { toHtmlLang } from '@/core/i18n/types'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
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
  const { t } = useTranslation(['rbac', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const isAr = toHtmlLang(locale) === 'ar'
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

  const role = roleQ.data
  const localizedRoleName = role ? pickLocalized(role.nameEn, role.nameAr, locale) : t('matrix')
  useLocalizedDocumentTitle(`${localizedRoleName} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const scopeLabel = (scopeType: string) =>
    scopeType === 'PLATFORM' ? t('scopeType.PLATFORM') : scopeType === 'COMPANY' ? t('scopeType.COMPANY') : scopeType

  if (roleQ.isLoading || catalogQ.isLoading) return <div className="h-64 animate-pulse rounded-xl bg-surface-subtle" />
  if (!role || !catalogQ.data) return <div className="text-sm text-red-700">{t('roles.notFound')}</div>

  const initialIds = role.rolePermissions.map((rp) => rp.permissionId)
  const canEdit = hasClientPermission(adminUser, 'rbac.permission.manage')
  const secondaryName = isAr ? role.nameEn : role.nameAr
  const formattedRank = formatInteger(role.hierarchyRank, locale)
  const formattedUserCount = formatInteger(role.roleAssignments.length, locale)

  const handleSave = async (permissionIds: string[]) => {
    setSaving(true)
    try {
      await saveRolePermissionsMatrixFn({ data: { roleId: role.id, permissionIds } })
      await queryClient.invalidateQueries({ queryKey: ['rbac'] })
      toast.success(t('roles.matrixSavedToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${localizedRoleName} (${role.code})`}
        subtitle={
          secondaryName
            ? t('roles.detailSubtitle', { secondaryName, rank: formattedRank, userCount: formattedUserCount })
            : t('roles.detailSubtitleSimple', { rank: formattedRank, userCount: formattedUserCount })
        }
        actions={
          <>
            <Badge variant={role.scopeType === 'PLATFORM' ? 'default' : 'outline'}>{scopeLabel(role.scopeType)}</Badge>
            <Button variant="outline" size="sm" asChild><Link to="/admin/rbac">{t('roles.backToRoles')}</Link></Button>
          </>
        }
      />

      <Tabs defaultValue="matrix">
        <TabsList>
          <TabsTrigger value="matrix">{t('roles.tabMatrix')}</TabsTrigger>
          <TabsTrigger value="users">{t('roles.tabUsers', { userCount: formattedUserCount })}</TabsTrigger>
          {canViewAudit && <TabsTrigger value="audit">{t('roles.tabAudit')}</TabsTrigger>}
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
          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('roles.colDisplayName')}</TableHead>
                  <TableHead>{t('app.email', { ns: 'common' })}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {role.roleAssignments.length > 0 ? role.roleAssignments.map((ra) => (
                  <TableRow key={ra.id}>
                    <TableCell className="font-medium">{ra.userProfile.displayName}</TableCell>
                    <TableCell dir="ltr" className="text-xs">{ra.userProfile.email}</TableCell>
                  </TableRow>
                )) : (
                  <TableRow><TableCell colSpan={2} className="h-20 text-center text-sm text-ink-subtle">{t('roles.noAssignedUsers')}</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {canViewAudit && (
          <TabsContent value="audit" className="pt-4">
            <div className="rounded-xl border border-border bg-surface">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('roles.colAction')}</TableHead>
                    <TableHead>{t('roles.colActor')}</TableHead>
                    <TableHead>{t('roles.colTimestamp')}</TableHead>
                    <TableHead>{t('roles.colReason')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(auditQ.data ?? []).length > 0 ? auditQ.data?.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell dir="ltr" className="font-mono text-xs">{a.action}</TableCell>
                      <TableCell dir={a.actorEmail ? 'ltr' : undefined} className="text-xs">{a.actorEmail ?? t('roles.systemActor')}</TableCell>
                      <TableCell className="text-xs">{formatDateTime(a.createdAt, locale)}</TableCell>
                      <TableCell className="text-xs">{a.reason ?? '—'}</TableCell>
                    </TableRow>
                  )) : (
                    <TableRow><TableCell colSpan={4} className="h-20 text-center text-sm text-ink-subtle">{t('roles.noAuditRecords')}</TableCell></TableRow>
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
