import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Check, Plus, ShieldAlert, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { hasClientPermission } from '@/components/ui/permission-gate'
import { formatInteger, getSiteName, pickLocalized, translateError } from '@/core/i18n/format'
import { useLocalizedDocumentTitle } from '@/core/i18n/use-localized-title'
import { queryKeys } from '@/core/query/query-keys'
import { useAdminUiStore } from '@/modules/admin/presentation/store/use-admin-ui-store'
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
  const { t } = useTranslation(['rbac', 'common', 'errors'])
  const locale = useAdminUiStore((s) => s.locale)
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

  useLocalizedDocumentTitle(`${t('effective.title')} | ${getSiteName(locale, t('app.name', { ns: 'common' }))}`)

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

  const sourceLabel = (source: string) => {
    switch (source) {
      case 'ROLE': return t('effective.source.ROLE')
      case 'GRANT_OVERRIDE': return t('effective.source.GRANT_OVERRIDE')
      case 'DENY_OVERRIDE': return t('effective.source.DENY_OVERRIDE')
      default: return source
    }
  }

  const canManageOverrides = hasClientPermission(adminUser, 'rbac.override.manage')
  const allPerms = (catalogQ.data ?? []).flatMap((m) =>
    m.permissions.map((p) => ({ ...p, moduleName: pickLocalized(m.nameEn, m.nameAr, locale) })),
  )
  const q = search.trim().toLowerCase()
  const filteredPerms = allPerms.filter(
    (p) =>
      !q ||
      p.code.toLowerCase().includes(q) ||
      p.nameEn.toLowerCase().includes(q) ||
      p.nameAr.includes(search.trim()),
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
      toast.success(t('effective.overrideSavedToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  const handleRevoke = async (id: string) => {
    try {
      await revokePermissionOverrideFn({ data: { id } })
      await queryClient.invalidateQueries({ queryKey: ['rbac'] })
      toast.success(t('effective.overrideRevokedToast'))
    } catch (err) {
      toast.error(translateError(err, t))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('effective.title')}
        subtitle={t('effective.subtitle')}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin/rbac">{t('roles.backToRoles')}</Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 pt-6">
          <div className="min-w-[260px] flex-1 space-y-1.5">
            <Label>{t('effective.selectUser')}</Label>
            <select
              className="h-10 w-full rounded-md border border-hairline-strong bg-surface px-3 text-sm"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
            >
              <option value="">{t('effective.chooseUser')}</option>
              {usersQ.data?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[220px] space-y-1.5">
            <Label>{t('filterPermissions')}</Label>
            <Input
              placeholder={t('effective.filterPlaceholder')}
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
              <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">{t('effective.activeRoles')}</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {effQ.data.roleCodes.length > 0 ? (
                  effQ.data.roleCodes.map((rc) => <Badge key={rc} variant="outline" dir="ltr">{rc}</Badge>)
                ) : (
                  <span className="text-xs text-ink-subtle">{t('effective.noActiveRoles')}</span>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">{t('effective.effectivePermissions')}</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-bold text-foreground">{formatInteger(effQ.data.permissions.length, locale)}</p></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">{t('effective.activeOverrides')}</CardTitle></CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-foreground">
                  {formatInteger((ovQ.data ?? []).filter((o) => o.status === 'ACTIVE').length, locale)}
                </p>
              </CardContent>
            </Card>
          </div>

          {canManageOverrides && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ShieldAlert className="h-4 w-4 text-cobalt" />{t('effective.addOverrideTitle')}</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={handleAddOverride} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="space-y-1 lg:col-span-2">
                    <Label>{t('effective.permission')}</Label>
                    <select required className="h-10 w-full rounded-md border px-3 text-sm" value={ovForm.permissionId} onChange={(e) => setOvForm({ ...ovForm, permissionId: e.target.value })}>
                      <option value="">{t('effective.selectPermission')}</option>
                      {allPerms.map((p) => (
                        <option key={p.id} value={p.id}>{p.code}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>{t('effective.effect')}</Label>
                    <select className="h-10 w-full rounded-md border px-3 text-sm" value={ovForm.effect} onChange={(e) => setOvForm({ ...ovForm, effect: e.target.value as 'GRANT' | 'DENY' })}>
                      <option value="GRANT">{t('effective.effectGrant')}</option>
                      <option value="DENY">{t('effective.effectDeny')}</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>{t('effective.effectiveFrom')}</Label>
                    <Input type="date" required value={ovForm.effectiveFrom} onChange={(e) => setOvForm({ ...ovForm, effectiveFrom: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label>{t('effective.effectiveTo')}</Label>
                    <Input type="date" value={ovForm.effectiveTo} onChange={(e) => setOvForm({ ...ovForm, effectiveTo: e.target.value })} />
                  </div>
                  <div className="space-y-1 sm:col-span-2 lg:col-span-4">
                    <Label>{t('effective.reasonAudit')}</Label>
                    <Input required minLength={3} placeholder={t('effective.reasonPlaceholder')} value={ovForm.reason} onChange={(e) => setOvForm({ ...ovForm, reason: e.target.value })} />
                  </div>
                  <div className="flex items-end">
                    <Button type="submit" className="w-full gap-1.5"><Plus className="h-4 w-4" />{t('effective.saveOverride')}</Button>
                  </div>
                </form>

                {(ovQ.data ?? []).length > 0 && (
                  <div className="mt-4 rounded-lg border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t('effective.permission')}</TableHead>
                          <TableHead>{t('effective.effect')}</TableHead>
                          <TableHead>{t('app.status', { ns: 'common' })}</TableHead>
                          <TableHead>{t('roles.colReason')}</TableHead>
                          <TableHead />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {ovQ.data?.map((o) => (
                          <TableRow key={o.id}>
                            <TableCell dir="ltr" className="font-mono text-xs">{o.permission.code}</TableCell>
                            <TableCell>
                              <Badge variant={o.effect === 'DENY' ? 'destructive' : 'default'}>
                                {t(o.effect === 'DENY' ? 'status.DENY' : 'status.GRANT', { ns: 'common' })}
                              </Badge>
                            </TableCell>
                            <TableCell><StatusBadge status={o.status} /></TableCell>
                            <TableCell className="text-xs text-muted-foreground">{o.reason}</TableCell>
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
            <CardHeader><CardTitle className="text-base">{t('effective.breakdownTitle')}</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('effective.colModule')}</TableHead>
                    <TableHead>{t('effective.permission')}</TableHead>
                    <TableHead>{t('effective.colDecision')}</TableHead>
                    <TableHead>{t('effective.colSources')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPerms.map((p) => {
                    const allowed = effectiveSet.has(p.code)
                    const sources = effQ.data.permissionSources.filter((s) => s.code === p.code)
                    return (
                      <TableRow key={p.id}>
                        <TableCell className="text-xs">{p.moduleName}</TableCell>
                        <TableCell>
                          <p className="text-xs font-medium">{pickLocalized(p.nameEn, p.nameAr, locale)}</p>
                          <p dir="ltr" className="font-mono text-[11px] text-cobalt">{p.code}</p>
                        </TableCell>
                        <TableCell>
                          {allowed ? (
                            <Badge className="gap-1"><Check className="h-3 w-3" />{t('effective.allowed')}</Badge>
                          ) : (
                            <Badge variant="outline" className="gap-1 text-ink-subtle"><X className="h-3 w-3" />{t('effective.denied')}</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="flex flex-wrap gap-1">
                            {sources.map((s, idx) => (
                              <Badge key={`${s.origin}-${idx}`} variant={s.source === 'DENY_OVERRIDE' ? 'destructive' : s.source === 'GRANT_OVERRIDE' ? 'default' : 'outline'} className="text-[10px]">
                                {sourceLabel(s.source)}: <span dir="ltr" className="ms-1 font-mono">{s.origin}</span>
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
