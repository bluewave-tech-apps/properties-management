import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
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
  const { t } = useTranslation(['rbac', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
  const queryClient = useQueryClient()
  const [userProfileId, setUserProfileId] = useState('')
  const [roleId, setRoleId] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().slice(0, 10))
  const [scopeIds, setScopeIds] = useState<string[]>([])
  const [reason, setReason] = useState('')

  useLocalizedDocumentTitle(`${t('assignments.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

  const assignsQ = useQuery({ queryKey: queryKeys.roleAssignments(adminUser.activeCompanyId), queryFn: () => listRoleAssignmentsFn({ data: {} }) })
  const usersQ = useQuery({ queryKey: queryKeys.users(adminUser.activeCompanyId), queryFn: () => listUsersFn({ data: {} }) })
  const rolesQ = useQuery({ queryKey: queryKeys.roles(adminUser.activeCompanyId), queryFn: () => listRolesFn({ data: {} }) })
  const scopesQ = useQuery({ queryKey: queryKeys.dataScopes(adminUser.activeCompanyId), queryFn: () => listDataScopesFn() })

  const scopeLabel = (scopeType: string) => {
    switch (scopeType) {
      case 'PLATFORM': return t('scopeType.PLATFORM')
      case 'COMPANY': return t('scopeType.COMPANY')
      case 'BRANCH': return t('scopeType.BRANCH')
      case 'DEPARTMENT': return t('scopeType.DEPARTMENT')
      case 'TEAM': return t('scopeType.TEAM')
      case 'OWN_RECORDS': return t('scopeType.OWN_RECORDS')
      case 'ASSIGNED_RECORDS': return t('scopeType.ASSIGNED_RECORDS')
      case 'SPECIFIC_PROPERTIES': return t('scopeType.SPECIFIC_PROPERTIES')
      case 'SPECIFIC_UNITS': return t('scopeType.SPECIFIC_UNITS')
      default: return scopeType
    }
  }

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await assignRoleFn({ data: { userProfileId, roleId, effectiveFrom, dataScopeIds: scopeIds, reason } })
      await queryClient.invalidateQueries({ queryKey: ['rbac'] })
      setReason('')
      setScopeIds([])
      toast.success(t('assignments.assignedToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const handleRevoke = async (id: string) => {
    try {
      await revokeRoleAssignmentFn({ data: { id } })
      await queryClient.invalidateQueries({ queryKey: ['rbac'] })
      toast.success(t('assignments.revokedToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('assignments.title')} subtitle={t('assignments.subtitle')} />

      <Card>
        <CardHeader><CardTitle className="text-base">{t('assignments.cardTitle')}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleAssign} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label>{t('assignments.user')} *</Label>
              <select required className="h-10 w-full rounded-md border px-3 text-sm" value={userProfileId} onChange={(e) => setUserProfileId(e.target.value)}>
                <option value="">{t('assignments.selectUser')}</option>
                {usersQ.data?.map((u) => <option key={u.id} value={u.id}>{u.displayName} ({u.email})</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label>{t('assignments.role')} *</Label>
              <select required className="h-10 w-full rounded-md border px-3 text-sm" value={roleId} onChange={(e) => setRoleId(e.target.value)}>
                <option value="">{t('assignments.selectRole')}</option>
                {rolesQ.data?.map((r) => (
                  <option key={r.id} value={r.id}>
                    {pickLocalized(r.nameEn, r.nameAr, locale)} ({scopeLabel(r.scopeType)})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>{t('assignments.effectiveFrom')} *</Label>
              <Input type="date" required value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>{t('assignments.reason')}</Label>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('assignments.reasonPlaceholder')} />
            </div>
            {scopesQ.data && scopesQ.data.length > 0 && (
              <div className="col-span-full space-y-1">
                <Label>{t('assignments.attachScopes')}</Label>
                <div className="flex flex-wrap gap-3 rounded-md border p-2.5">
                  {scopesQ.data.map((s) => (
                    <label key={s.id} className="flex items-center gap-1.5 text-xs">
                      <input type="checkbox" checked={scopeIds.includes(s.id)} onChange={(e) => setScopeIds((prev) => e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id))} />
                      <span>{pickLocalized(s.nameEn, s.nameAr, locale)} ({scopeLabel(s.scopeType)})</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="col-span-full flex justify-end"><Button type="submit">{t('assignments.submit')}</Button></div>
          </form>
        </CardContent>
      </Card>

      <div className="rounded-xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('assignments.user')}</TableHead>
              <TableHead>{t('assignments.role')}</TableHead>
              <TableHead>{t('app.company', { ns: 'common' })}</TableHead>
              <TableHead>{t('assignments.colScopes')}</TableHead>
              <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {assignsQ.data?.map((a) => (
              <TableRow key={a.id}>
                <TableCell>
                  <div className="text-sm font-medium">{a.userProfile.displayName}</div>
                  <div dir="ltr" className="text-xs text-muted-foreground">{a.userProfile.email}</div>
                </TableCell>
                <TableCell className="text-xs font-semibold">{pickLocalized(a.role.nameEn, a.role.nameAr, locale)}</TableCell>
                <TableCell className="text-xs">
                  {a.company ? pickLocalized(a.company.legalNameEn, a.company.legalNameAr, locale) : t('scopeType.PLATFORM')}
                </TableCell>
                <TableCell className="text-xs">
                  {a.scopes.map((s) => pickLocalized(s.dataScope.nameEn, s.dataScope.nameAr, locale)).join(', ') || t('app.default', { ns: 'common' })}
                </TableCell>
                <TableCell><StatusBadge status={a.status} /></TableCell>
                <TableCell>
                  {a.status === 'ACTIVE' && (
                    <Button variant="ghost" size="sm" onClick={() => handleRevoke(a.id)}>
                      {t('assignments.revoke')}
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
